import json
import boto3
from datetime import datetime, timedelta
from decimal import Decimal
import uuid

# Initialize clients
dynamodb = boto3.resource('dynamodb')
ses_client = boto3.client('ses', region_name='eu-north-1')

# SES Configuration
SENDER_EMAIL = 'vardhiyp@amazon.com'

# Table references
bookings_table = dynamodb.Table('Bookings')
parking_zones_table = dynamodb.Table('ParkingZones')
users_table = dynamodb.Table('Users')
waitlist_table = dynamodb.Table('Waitlist')
pricing_table = dynamodb.Table('PricingRules')
penalties_table = dynamodb.Table('Penalties')
revenue_table = dynamodb.Table('Revenue')
security_table = dynamodb.Table('SecurityAlerts')

# Refund tiers: minutes before start -> refund %
REFUND_TIERS = [
    (120, 85),   # > 2 hours: 85%
    (60, 60),    # 1-2 hours: 60%
    (30, 30),    # 30min-1hr: 30%
    (0, 0),      # < 30 min: 0% (no refund)
]

NOSHOW_PENALTY = Decimal('50')
OVERSTAY_PENALTY_PER_HOUR = Decimal('75')


def get_penalty_config():
    """Get penalty rates from DB (admin-configurable). Falls back to defaults."""
    try:
        result = pricing_table.get_item(Key={'zoneId': '_system_penalties', 'ruleType': 'hourly'})
        if 'Item' in result:
            item = result['Item']
            return {
                'noshow': Decimal(str(item.get('normalRate', 100))),
                'overstay_per_hour': Decimal(str(item.get('peakRate', 75))),
            }
    except:
        pass
    return {'noshow': NOSHOW_PENALTY, 'overstay_per_hour': OVERSTAY_PENALTY_PER_HOUR}


def lambda_handler(event, context):
    """Main Lambda handler for parking management"""
    try:
        http_method = event.get('httpMethod', 'POST')
        path = event.get('path', '')
        body = json.loads(event.get('body', '{}')) if event.get('body') else {}
        query_params = event.get('queryStringParameters', {}) or {}

        headers = {
            'Content-Type': 'application/json',
            'Access-Control-Allow-Origin': '*',
            'Access-Control-Allow-Headers': 'Content-Type,Authorization',
            'Access-Control-Allow-Methods': 'GET,POST,PUT,DELETE,OPTIONS'
        }

        if http_method == 'OPTIONS':
            return {'statusCode': 200, 'headers': headers, 'body': ''}

        # Route requests
        if '/bookings' in path:
            if http_method == 'POST':
                action = body.get('action')
                if action == 'scan_entry':
                    result = scan_entry(body.get('booking_id'))
                elif action == 'scan_exit':
                    result = scan_exit(body.get('booking_id'))
                elif action == 'check_noshow':
                    result = check_noshow()
                elif action == 'check_overstay':
                    result = check_overstay()
                elif action == 'extend':
                    result = extend_booking(body)
                elif action == 'send_reminders':
                    result = send_booking_reminders()
                else:
                    result = create_booking(body, event.get('headers', {}))
            elif http_method == 'GET':
                result = get_user_bookings(query_params)
            elif http_method == 'DELETE':
                booking_id = path.split('/')[-1]
                result = cancel_booking(booking_id, body)
            else:
                result = resp(400, {'error': 'Invalid method'})
        elif '/zones' in path:
            if http_method == 'GET':
                result = get_zones(query_params)
            elif http_method == 'POST':
                result = create_zone(body)
            elif http_method == 'PUT':
                result = update_zone(body)
            elif http_method == 'DELETE':
                result = delete_zone(body)
            else:
                result = resp(400, {'error': 'Invalid method'})
        elif '/waitlist' in path:
            if http_method == 'POST':
                action = body.get('action')
                if action == 'confirm':
                    result = confirm_waitlist(body)
                else:
                    result = join_waitlist(body)
            elif http_method == 'GET':
                result = get_waitlist_position(query_params)
            elif http_method == 'DELETE':
                result = leave_waitlist(body)
            else:
                result = resp(400, {'error': 'Invalid method'})
        elif '/pricing' in path:
            if http_method == 'GET':
                result = get_pricing(query_params)
            elif http_method == 'POST':
                result = save_pricing(body)
            else:
                result = resp(400, {'error': 'Invalid method'})
        elif '/analytics' in path:
            if 'revenue' in path:
                result = get_revenue_summary(query_params)
            elif 'trends' in path:
                result = get_revenue_trends(query_params)
            else:
                result = resp(400, {'error': 'Invalid analytics endpoint'})
        elif '/security' in path:
            if http_method == 'POST':
                result = create_security_alert(body)
            elif http_method == 'GET':
                result = get_security_alerts(query_params)
            elif http_method == 'PUT':
                result = update_security_alert(body)
            else:
                result = resp(400, {'error': 'Invalid method'})
        elif '/help' in path:
            if http_method == 'POST':
                result = create_help_request(body)
            else:
                result = resp(400, {'error': 'Invalid method'})
        elif '/users' in path:
            if http_method == 'GET':
                result = get_user(query_params)
            elif http_method == 'PUT':
                result = update_user(body)
            else:
                result = resp(400, {'error': 'Invalid method'})
        else:
            result = resp(404, {'error': 'Endpoint not found'})

        result['headers'] = headers
        return result

    except Exception as e:
        return {'statusCode': 500, 'headers': {
            'Content-Type': 'application/json',
            'Access-Control-Allow-Origin': '*'
        }, 'body': json.dumps({'error': str(e)})}


def resp(code, body):
    return {'statusCode': code, 'body': json.dumps(body, default=str)}


# ==================== BOOKINGS ====================

def create_booking(data, request_headers=None):
    zone_id = data.get('zone_id')
    slot_id = data.get('slot_id') or data.get('slot')
    date_str = data.get('date', '')
    start_time = data.get('start_time', '')
    end_time = data.get('end_time', '')
    amount = data.get('amount', 0)

    # Combine date + time into full ISO if not already
    if date_str and start_time and 'T' not in start_time:
        start_time = f"{date_str}T{start_time}:00"
    if date_str and end_time and 'T' not in end_time:
        end_time = f"{date_str}T{end_time}:00"

    # Get user_id from body or decode from JWT token
    user_id = data.get('user_id', '')
    if not user_id and request_headers:
        token = (request_headers.get('Authorization') or request_headers.get('authorization') or '').replace('Bearer ', '')
        if token:
            try:
                import base64
                parts = token.split('.')
                if len(parts) >= 2:
                    payload = parts[1]
                    payload += '=' * (4 - len(payload) % 4)
                    decoded = json.loads(base64.b64decode(payload))
                    # Priority: email > cognito:username > sub
                    user_id = decoded.get('email', '') or decoded.get('cognito:username', '') or decoded.get('sub', '')
            except Exception:
                pass

    if not zone_id:
        return resp(400, {'error': 'zone_id is required'})
    if not user_id:
        return resp(400, {'error': 'user_id is required (provide in body or Authorization header)'})
    if not start_time or not end_time:
        return resp(400, {'error': 'start_time and end_time are required'})

    # Get zone record (slotId = "default")
    zone_result = parking_zones_table.get_item(Key={'zoneId': zone_id, 'slotId': 'default'})
    if 'Item' not in zone_result:
        return resp(404, {'error': 'Zone not found'})

    zone = zone_result['Item']
    available = int(zone.get('available_slots', 0))

    if available <= 0:
        return resp(409, {'error': 'No available slots. Join waitlist.'})

    # Use the slot user selected, or assign next available
    total = int(zone.get('total_slots', 20))
    if slot_id and slot_id.startswith('slot-'):
        slot_number = int(slot_id.replace('slot-', ''))
    else:
        slot_number = total - available + 1

    booking_id = f"BK-{datetime.utcnow().strftime('%Y%m%d')}-{str(uuid.uuid4())[:6].upper()}"
    now = datetime.utcnow().isoformat()

    # Calculate cost: use provided amount or calculate from pricing/zone rate
    if amount and float(amount) > 0:
        cost = Decimal(str(amount))
    else:
        cost = calculate_cost(zone_id, start_time, end_time)
        if cost == Decimal('0'):
            hourly_rate = float(zone.get('hourly_rate', 30))
            start_dt = datetime.fromisoformat(start_time.replace('Z', '').split('+')[0])
            end_dt = datetime.fromisoformat(end_time.replace('Z', '').split('+')[0])
            duration_hours = (end_dt - start_dt).total_seconds() / 3600
            cost = Decimal(str(round(duration_hours * hourly_rate, 2)))

    # Pre-payment: deduct from wallet if balance available (booking still proceeds if wallet is 0)
    # Decrement available_slots (with condition check)
    try:
        parking_zones_table.update_item(
            Key={'zoneId': zone_id, 'slotId': 'default'},
            UpdateExpression='SET available_slots = available_slots - :one',
            ConditionExpression='available_slots > :zero',
            ExpressionAttributeValues={':one': 1, ':zero': 0}
        )
    except Exception:
        return resp(409, {'error': 'Slot taken. Try again.'})

    # Create booking record
    booking_item = {
        'bookingId': booking_id,
        'userId': user_id,
        'zoneId': zone_id,
        'zoneName': zone.get('zone_name', zone_id),
        'slotNumber': slot_number,
        'slotId': slot_id or f'slot-{slot_number}',
        'startTime': start_time,
        'endTime': end_time,
        'amount': cost,
        'cost': cost,
        'status': 'confirmed',
        'entryScanned': False,
        'exitScanned': False,
        'createdAt': now,
    }
    bookings_table.put_item(Item=booking_item)

    # Record revenue
    record_revenue(zone_id, float(cost))

    # Deduct from wallet
    deduct_wallet(user_id, cost, f'Booking {booking_id}')

    # Send confirmation email
    email = data.get('user_email', user_id if '@' in user_id else '')
    if email:
        zone_name = zone.get('zone_name', zone_id)
        send_booking_confirmation_email(email, booking_id, zone_name, slot_number, start_time, end_time, float(cost))

    return resp(201, {
        'message': 'Booking confirmed',
        'booking_id': booking_id,
        'bookingId': booking_id,
        'zone_id': zone_id,
        'zoneName': zone.get('zone_name', zone_id),
        'slot_number': slot_number,
        'slot_id': slot_id or f'slot-{slot_number}',
        'cost': float(cost),
        'amount': float(cost),
        'start_time': start_time,
        'end_time': end_time,
        'userId': user_id,
        'status': 'confirmed',
    })


def get_user_bookings(params):
    user_id = params.get('user_id')
    if not user_id:
        return resp(400, {'error': 'user_id required'})

    if user_id == 'all':
        result = bookings_table.scan()
    else:
        # Try exact match first
        result = bookings_table.scan(
            FilterExpression=boto3.dynamodb.conditions.Attr('userId').eq(user_id)
        )
        # If no results and user_id looks like an email, also try contains
        if not result.get('Items') and '@' in user_id:
            result = bookings_table.scan(
                FilterExpression=boto3.dynamodb.conditions.Attr('userId').contains(user_id.split('@')[0])
            )

    bookings = result.get('Items', [])
    for b in bookings:
        for k, v in b.items():
            if isinstance(v, Decimal):
                b[k] = float(v)

    # Sort by createdAt descending (newest first)
    bookings.sort(key=lambda x: x.get('createdAt', ''), reverse=True)

    return resp(200, {'bookings': bookings, 'count': len(bookings)})


def cancel_booking(booking_id, body=None):
    if not booking_id or booking_id == 'bookings':
        booking_id = body.get('booking_id') if body else None
    if not booking_id:
        return resp(400, {'error': 'booking_id required'})

    # Find booking
    result = bookings_table.query(
        KeyConditionExpression=boto3.dynamodb.conditions.Key('bookingId').eq(booking_id)
    )
    items = result.get('Items', [])
    if not items:
        return resp(404, {'error': 'Booking not found'})

    booking = items[0]
    if booking['status'] != 'confirmed':
        return resp(400, {'error': f'Cannot cancel. Status: {booking["status"]}'})

    # Calculate refund based on time before start
    now = datetime.utcnow()
    start = datetime.fromisoformat(booking['startTime'].replace('Z', '').split('+')[0])
    mins_before = max(0, (start - now).total_seconds() / 60)

    refund_percent = 0
    for threshold, percent in REFUND_TIERS:
        if mins_before >= threshold:
            refund_percent = percent
            break

    cost = float(booking.get('cost', 0))
    refund_amount = round(cost * refund_percent / 100, 2)

    # Update booking status
    bookings_table.update_item(
        Key={'bookingId': booking['bookingId'], 'userId': booking['userId']},
        UpdateExpression='SET #s = :cancelled, cancelledAt = :now, refundAmount = :refund, refundPercent = :pct',
        ExpressionAttributeNames={'#s': 'status'},
        ExpressionAttributeValues={
            ':cancelled': 'cancelled', ':now': now.isoformat(),
            ':refund': Decimal(str(refund_amount)), ':pct': refund_percent
        }
    )

    # Free slot — increment available_slots
    parking_zones_table.update_item(
        Key={'zoneId': booking['zoneId'], 'slotId': 'default'},
        UpdateExpression='SET available_slots = available_slots + :one',
        ExpressionAttributeValues={':one': 1}
    )

    # Credit refund to wallet
    if refund_amount > 0:
        credit_wallet(booking['userId'], Decimal(str(refund_amount)), f'Refund: {booking_id} ({refund_percent}%)')

    # Notify next in waitlist
    notify_waitlist(booking['zoneId'])

    return resp(200, {
        'message': 'Booking cancelled',
        'booking_id': booking_id,
        'refund_percent': refund_percent,
        'refund_amount': refund_amount,
    })


def scan_entry(booking_id):
    """Entry policy:
    - Up to 15 min before start time: free entry (grace period)
    - More than 15 min early: allowed, but charged per-minute for extra early time
    - After start time: normal entry (late arrival handled by no-show checker)
    """
    if not booking_id:
        return resp(400, {'error': 'booking_id required'})

    result = bookings_table.query(
        KeyConditionExpression=boto3.dynamodb.conditions.Key('bookingId').eq(booking_id)
    )
    if not result.get('Items'):
        return resp(404, {'error': 'Booking not found'})

    booking = result['Items'][0]
    if booking['status'] != 'confirmed':
        return resp(400, {'error': f'Status is {booking["status"]}, expected confirmed'})
    if booking.get('entryScanned'):
        return resp(400, {'error': 'Entry already scanned'})

    now = datetime.utcnow()
    start = datetime.fromisoformat(booking['startTime'].replace('Z', '').split('+')[0])
    mins_early = (start - now).total_seconds() / 60  # positive = early, negative = late

    early_charge = Decimal('0')
    early_minutes = 0

    if mins_early > 15:
        # User is more than 15 min early → charge per-minute for extra time beyond grace
        early_minutes = int(mins_early - 15)  # minutes beyond the 15-min free grace

        # Get zone's hourly rate for per-minute calculation
        zone_result = parking_zones_table.get_item(Key={'zoneId': booking['zoneId'], 'slotId': 'default'})
        zone = zone_result.get('Item', {})
        hourly_rate = float(zone.get('hourly_rate', 30))
        per_minute_rate = hourly_rate / 60

        early_charge = Decimal(str(round(early_minutes * per_minute_rate, 2)))

        # Deduct early entry charge from wallet
        deduct_wallet(booking['userId'], early_charge, f'Early entry charge ({early_minutes} min before grace)')

    # Mark entry
    bookings_table.update_item(
        Key={'bookingId': booking['bookingId'], 'userId': booking['userId']},
        UpdateExpression='SET entryScanned = :t, entryTime = :now, #s = :status, earlyCharge = :ec, earlyMinutes = :em',
        ExpressionAttributeNames={'#s': 'status'},
        ExpressionAttributeValues={
            ':t': True,
            ':now': now.isoformat(),
            ':status': 'checked-in',
            ':ec': early_charge,
            ':em': early_minutes,
        }
    )

    response = {
        'message': 'Entry granted',
        'booking_id': booking_id,
        'zone': booking['zoneId'],
        'slot': booking['slotId'],
        'end_time': booking['endTime'],
    }

    if early_charge > 0:
        response['message'] = f'Entry granted. Early arrival charge: ₹{float(early_charge)} ({early_minutes} min before grace period)'
        response['early_charge'] = float(early_charge)
        response['early_minutes'] = early_minutes
    elif mins_early > 0:
        response['message'] = 'Entry granted (within grace period — no extra charge)'

    return resp(200, response)


def scan_exit(booking_id):
    """Exit scan handles 3 scenarios with email notifications:
    1. Normal exit: exits within booked time → smooth, no charges
    2. Early exit: exits before 80% of time → refund unused time (minus 10% fee)
    3. Overstay exit: exits after booked time → penalty charged from wallet
    Extension is prepaid (charged at extend time), so extended bookings have later endTime.
    """
    if not booking_id:
        return resp(400, {'error': 'booking_id required'})

    result = bookings_table.query(
        KeyConditionExpression=boto3.dynamodb.conditions.Key('bookingId').eq(booking_id)
    )
    if not result.get('Items'):
        return resp(404, {'error': 'Booking not found'})

    booking = result['Items'][0]

    if not booking.get('entryScanned'):
        return resp(400, {'error': 'Entry not scanned yet. User must scan QR at entry gate first.'})
    if booking.get('exitScanned'):
        return resp(400, {'error': 'Exit already scanned'})
    if booking['status'] != 'checked-in':
        return resp(400, {'error': f'Cannot exit. Status: {booking["status"]}. Must be checked-in.'})

    now = datetime.utcnow()
    entry_time = datetime.fromisoformat(booking.get('entryTime', booking['startTime']).replace('Z', '').split('+')[0])
    end_time = datetime.fromisoformat(booking['endTime'].replace('Z', '').split('+')[0])

    actual_mins = (now - entry_time).total_seconds() / 60
    overstay_mins = max(0, (now - end_time).total_seconds() / 60)
    booked_mins = (end_time - entry_time).total_seconds() / 60

    penalty_config = get_penalty_config()
    overstay_rate = penalty_config['overstay_per_hour']

    penalty = Decimal('0')
    early_exit_refund = Decimal('0')
    exit_type = 'normal'

    if overstay_mins > 0:
        exit_type = 'overstay'
        penalty = Decimal(str(round(overstay_mins / 60 * float(overstay_rate), 2)))
        deduct_wallet(booking['userId'], penalty, f'Overstay penalty: {booking_id} ({int(overstay_mins)} min)')
    elif actual_mins < booked_mins * 0.8:
        exit_type = 'early'
        unused_mins = booked_mins - actual_mins
        cost = float(booking.get('cost', 0))
        if cost > 0 and booked_mins > 0:
            raw_refund = cost * (unused_mins / booked_mins)
            early_exit_refund = Decimal(str(round(raw_refund * 0.9, 2)))
            credit_wallet(booking['userId'], early_exit_refund, f'Early exit refund: {booking_id}')

    # Mark booking completed
    bookings_table.update_item(
        Key={'bookingId': booking['bookingId'], 'userId': booking['userId']},
        UpdateExpression='SET exitScanned = :t, exitTime = :now, #s = :status, actualMinutes = :mins, overstayPenalty = :pen, earlyExitRefund = :ref, exitType = :etype',
        ExpressionAttributeNames={'#s': 'status'},
        ExpressionAttributeValues={
            ':t': True, ':now': now.isoformat(), ':status': 'completed',
            ':mins': Decimal(str(round(actual_mins, 1))),
            ':pen': penalty, ':ref': early_exit_refund, ':etype': exit_type,
        }
    )

    # Free slot
    parking_zones_table.update_item(
        Key={'zoneId': booking['zoneId'], 'slotId': 'default'},
        UpdateExpression='SET available_slots = available_slots + :one',
        ExpressionAttributeValues={':one': 1}
    )

    # Record revenue
    record_revenue(booking['zoneId'], float(booking.get('cost', 0)) + float(penalty))
    notify_waitlist(booking['zoneId'])

    # Send exit email to user
    user_email = booking['userId'] if '@' in booking['userId'] else ''
    if user_email:
        zone_name = booking.get('zoneName', booking.get('zoneId', ''))
        duration_text = f'{int(actual_mins // 60)}h {int(actual_mins % 60)}m' if actual_mins >= 60 else f'{int(actual_mins)} min'

        if exit_type == 'overstay':
            details = f'''
            <p style="color: #444; font-size: 14px; margin-bottom: 20px;">You have exited the parking. An overstay penalty was applied.</p>
            <table style="width: 100%; border-collapse: collapse; background: #fafafa; border-radius: 8px; overflow: hidden;">
                {email_detail_row('Booking ID', booking_id)}
                {email_detail_row('Zone', zone_name)}
                {email_detail_row('Parked Duration', duration_text)}
                {email_detail_row('Overstay', f'{int(overstay_mins)} minutes')}
                {email_detail_row('Penalty', f'<span style="color: #f44336; font-weight: 700;">₹{float(penalty)}</span>')}
            </table>
            <div style="margin-top: 20px; padding: 16px; background: #fff3e0; border-radius: 8px; border-left: 4px solid #ff9800;">
                <p style="margin: 0; color: #e65100; font-size: 13px; font-weight: 600;">₹{float(penalty)} deducted from your wallet.</p>
                <p style="margin: 6px 0 0; color: #555; font-size: 12px;">Use the Extend feature next time to avoid overstay penalties.</p>
            </div>
            '''
            html = email_template('Exit Confirmed — Overstay Penalty', details)
            send_email(user_email, f'Exit Confirmed (Overstay ₹{float(penalty)}) - {booking_id}', html)

        elif exit_type == 'early':
            details = f'''
            <p style="color: #444; font-size: 14px; margin-bottom: 20px;">You exited early. A partial refund has been credited to your wallet.</p>
            <table style="width: 100%; border-collapse: collapse; background: #fafafa; border-radius: 8px; overflow: hidden;">
                {email_detail_row('Booking ID', booking_id)}
                {email_detail_row('Zone', zone_name)}
                {email_detail_row('Parked Duration', duration_text)}
                {email_detail_row('Unused Time', f'{int(booked_mins - actual_mins)} minutes')}
                {email_detail_row('Refund (90%)', f'<span style="color: #4caf50; font-weight: 700;">₹{float(early_exit_refund)}</span>')}
            </table>
            <div style="margin-top: 20px; padding: 16px; background: #e8f5e9; border-radius: 8px; border-left: 4px solid #4caf50;">
                <p style="margin: 0; color: #2e7d32; font-size: 13px; font-weight: 600;">₹{float(early_exit_refund)} credited to your wallet.</p>
                <p style="margin: 6px 0 0; color: #555; font-size: 12px;">10% processing fee applied on early exit refunds.</p>
            </div>
            '''
            html = email_template('Exit Confirmed — Early Exit Refund', details)
            send_email(user_email, f'Exit Confirmed (Refund ₹{float(early_exit_refund)}) - {booking_id}', html)

        else:
            details = f'''
            <p style="color: #444; font-size: 14px; margin-bottom: 20px;">You have successfully exited. Thank you for using Park Sync!</p>
            <table style="width: 100%; border-collapse: collapse; background: #fafafa; border-radius: 8px; overflow: hidden;">
                {email_detail_row('Booking ID', booking_id)}
                {email_detail_row('Zone', zone_name)}
                {email_detail_row('Parked Duration', duration_text)}
                {email_detail_row('Status', '<span style="color: #4caf50; font-weight: 700;">Completed</span>')}
            </table>
            <div style="margin-top: 20px; padding: 16px; background: #e3f2fd; border-radius: 8px; border-left: 4px solid #1a237e;">
                <p style="margin: 0; color: #1a237e; font-size: 13px; font-weight: 600;">Booking completed. No extra charges.</p>
            </div>
            '''
            html = email_template('Exit Confirmed', details)
            send_email(user_email, f'Exit Confirmed - {booking_id}', html)

    return resp(200, {
        'message': 'Exit processed',
        'booking_id': booking_id,
        'exit_type': exit_type,
        'actual_minutes': round(actual_mins, 1),
        'overstay_minutes': round(overstay_mins, 1),
        'penalty': float(penalty),
        'early_exit_refund': float(early_exit_refund),
    })


# ==================== ZONES ====================

def get_zones(params):
    zone_id = params.get('zone_id')

    if zone_id:
        # Get specific zone
        result = parking_zones_table.get_item(Key={'zoneId': zone_id, 'slotId': 'default'})
        if 'Item' not in result:
            return resp(404, {'error': 'Zone not found'})
        zones = [result['Item']]
    else:
        # Get all zones (slotId = "default")
        result = parking_zones_table.scan(
            FilterExpression=boto3.dynamodb.conditions.Attr('slotId').eq('default')
        )
        zones = result.get('Items', [])

    # Get actual active bookings to calculate real-time availability
    try:
        active_bookings = bookings_table.scan(
            FilterExpression=(
                boto3.dynamodb.conditions.Attr('status').eq('confirmed') |
                boto3.dynamodb.conditions.Attr('status').eq('checked-in')
            )
        ).get('Items', [])
    except:
        active_bookings = []

    # Count active bookings per zone
    bookings_per_zone = {}
    for b in active_bookings:
        z_id = b.get('zoneId', '')
        bookings_per_zone[z_id] = bookings_per_zone.get(z_id, 0) + 1

    # Map snake_case DB fields to camelCase for frontend
    mapped = []
    for z in zones:
        for k, v in z.items():
            if isinstance(v, Decimal):
                z[k] = float(v)

        total = int(z.get('total_slots', 0))
        z_id = z.get('zoneId', '')
        # Real-time available = total - active bookings for this zone
        occupied = bookings_per_zone.get(z_id, 0)
        available = max(0, total - occupied)

        mapped.append({
            'zoneId': z_id,
            'zoneName': z.get('zone_name', ''),
            'floor': z.get('floor', ''),
            'hourlyRate': float(z.get('hourly_rate', 0)),
            'totalSlots': total,
            'availableSlots': available,
            'location': z.get('location', ''),
            'status': z.get('status', 'Active'),
            'slotTypes': z.get('slot_types', ['Car']),
            'createdAt': z.get('created_at', ''),
        })

    # Also return virtual slots endpoint info
    if zone_id and params.get('include_slots') == 'true':
        zone_mapped = mapped[0] if mapped else {}
        total = zone_mapped.get('totalSlots', 0)
        available = zone_mapped.get('availableSlots', 0)
        occupied = total - available
        slots = []
        for i in range(1, total + 1):
            slots.append({
                'slotId': f'slot-{i}',
                'status': 'occupied' if i <= occupied else 'available'
            })
        return resp(200, {'zone': zone_mapped, 'slots': slots})

    return resp(200, {'zones': mapped})


def create_zone(data):
    zone_id = uuid.uuid4().hex[:8]
    now = datetime.utcnow().isoformat()
    total_slots = int(data.get('total_slots', 20))

    zone_item = {
        'zoneId': zone_id,
        'slotId': 'default',
        'zone_name': data.get('zone_name', ''),
        'floor': data.get('floor', 'Ground'),
        'hourly_rate': Decimal(str(data.get('hourly_rate', 30))),
        'total_slots': total_slots,
        'available_slots': total_slots,
        'location': data.get('location', ''),
        'slot_types': data.get('slot_types', ['Car']),
        'status': data.get('status', 'Active'),
        'created_at': now,
    }

    parking_zones_table.put_item(Item=zone_item)

    return resp(201, {
        'message': 'Zone created',
        'zone_id': zone_id,
        'zoneName': data.get('zone_name', ''),
        'totalSlots': total_slots,
    })


def update_zone(data):
    zone_id = data.get('zone_id')
    if not zone_id:
        return resp(400, {'error': 'zone_id required'})

    updates = []
    values = {}
    field_map = {
        'zone_name': 'zone_name',
        'floor': 'floor',
        'hourly_rate': 'hourly_rate',
        'total_slots': 'total_slots',
        'available_slots': 'available_slots',
        'location': 'location',
        'slot_types': 'slot_types',
    }

    # Handle reserved word 'status' with expression attribute name
    names = {}
    if 'status' in data:
        updates.append('#zstatus = :zstatus')
        values[':zstatus'] = data['status']
        names['#zstatus'] = 'status'

    for frontend_key, db_key in field_map.items():
        if frontend_key in data:
            val = data[frontend_key]
            if db_key in ('hourly_rate',):
                val = Decimal(str(val))
            elif db_key in ('total_slots', 'available_slots'):
                val = int(val)
            updates.append(f'{db_key} = :{db_key}')
            values[f':{db_key}'] = val

    if not updates:
        return resp(400, {'error': 'No fields to update'})

    update_params = {
        'Key': {'zoneId': zone_id, 'slotId': 'default'},
        'UpdateExpression': 'SET ' + ', '.join(updates),
        'ExpressionAttributeValues': values,
    }
    if names:
        update_params['ExpressionAttributeNames'] = names

    parking_zones_table.update_item(**update_params)
    return resp(200, {'message': f'Zone {zone_id} updated'})


def delete_zone(data):
    zone_id = data.get('zone_id')
    if not zone_id:
        return resp(400, {'error': 'zone_id required'})

    parking_zones_table.delete_item(Key={'zoneId': zone_id, 'slotId': 'default'})
    return resp(200, {'message': f'Zone {zone_id} deleted'})


# ==================== WAITLIST ====================

def join_waitlist(data):
    zone_id = data.get('zone_id')
    user_id = data.get('user_id')
    if not zone_id or not user_id:
        return resp(400, {'error': 'zone_id and user_id required'})

    timestamp = int(datetime.utcnow().timestamp() * 1000)
    waitlist_table.put_item(Item={
        'zoneId': zone_id, 'timestamp': timestamp,
        'userId': user_id, 'status': 'waiting',
        'joinedAt': datetime.utcnow().isoformat(),
    })

    # Get position
    queue = get_queue(zone_id)
    pos = next((i + 1 for i, e in enumerate(queue) if e['userId'] == user_id), len(queue))

    return resp(201, {'message': 'Joined waitlist', 'position': pos, 'total': len(queue)})


def get_waitlist_position(params):
    zone_id = params.get('zone_id')
    user_id = params.get('user_id')
    if not zone_id or not user_id:
        return resp(400, {'error': 'zone_id and user_id required'})
    queue = get_queue(zone_id)
    entry = next((e for e in queue if e['userId'] == user_id), None)
    if not entry:
        return resp(404, {'error': 'Not in waitlist'})
    pos = queue.index(entry) + 1
    return resp(200, {'position': pos, 'total': len(queue), 'status': entry['status']})


def leave_waitlist(data):
    zone_id = data.get('zone_id')
    user_id = data.get('user_id')
    if not zone_id or not user_id:
        return resp(400, {'error': 'zone_id and user_id required'})
    queue = get_queue(zone_id)
    entry = next((e for e in queue if e['userId'] == user_id), None)
    if entry:
        waitlist_table.delete_item(Key={'zoneId': zone_id, 'timestamp': entry['timestamp']})
    return resp(200, {'message': 'Left waitlist'})


def get_queue(zone_id):
    result = waitlist_table.query(
        KeyConditionExpression=boto3.dynamodb.conditions.Key('zoneId').eq(zone_id),
        FilterExpression=boto3.dynamodb.conditions.Attr('status').eq('waiting'),
        ScanIndexForward=True
    )
    return result.get('Items', [])


def notify_waitlist(zone_id):
    """Offer slot to first person in waitlist when a slot frees up"""
    queue = get_queue(zone_id)
    if not queue:
        return
    first = queue[0]
    waitlist_table.update_item(
        Key={'zoneId': zone_id, 'timestamp': first['timestamp']},
        UpdateExpression='SET #s = :offered, offeredAt = :now',
        ExpressionAttributeNames={'#s': 'status'},
        ExpressionAttributeValues={':offered': 'offered', ':now': datetime.utcnow().isoformat()}
    )


# ==================== PRICING ====================

def get_pricing(params):
    zone_id = params.get('zone_id')
    if zone_id:
        result = pricing_table.query(
            KeyConditionExpression=boto3.dynamodb.conditions.Key('zoneId').eq(zone_id)
        )
    else:
        result = pricing_table.scan()
    items = result.get('Items', [])
    for item in items:
        for k, v in item.items():
            if isinstance(v, Decimal):
                item[k] = float(v)
    return resp(200, {'pricing': items})


def save_pricing(data):
    zone_id = data.get('zone_id')
    if not zone_id:
        return resp(400, {'error': 'zone_id required'})
    now = datetime.utcnow().isoformat()
    pricing_table.put_item(Item={
        'zoneId': zone_id, 'ruleType': 'hourly',
        'normalRate': Decimal(str(data.get('normal_rate', 40))),
        'peakRate': Decimal(str(data.get('peak_rate', 60))),
        'weekendRate': Decimal(str(data.get('weekend_rate', 50))),
        'peakStart': data.get('peak_start', '09:00'),
        'peakEnd': data.get('peak_end', '18:00'),
        'updatedAt': now,
    })
    return resp(200, {'message': 'Pricing saved'})


def calculate_cost(zone_id, start_time, end_time):
    """Calculate booking cost using pricing rules"""
    rule_result = pricing_table.query(
        KeyConditionExpression=boto3.dynamodb.conditions.Key('zoneId').eq(zone_id) &
                              boto3.dynamodb.conditions.Key('ruleType').eq('hourly')
    )
    if not rule_result.get('Items'):
        return Decimal('0')
    rule = rule_result['Items'][0]

    start = datetime.fromisoformat(start_time.replace('Z', '').split('+')[0])
    end = datetime.fromisoformat(end_time.replace('Z', '').split('+')[0])
    total_mins = (end - start).total_seconds() / 60

    peak_start = int(rule.get('peakStart', '09:00').split(':')[0])
    peak_end = int(rule.get('peakEnd', '18:00').split(':')[0])
    normal_rate = float(rule.get('normalRate', 40))
    peak_rate = float(rule.get('peakRate', 60))

    peak_mins = 0
    normal_mins = 0
    current = start
    for _ in range(int(total_mins)):
        if peak_start <= current.hour < peak_end:
            peak_mins += 1
        else:
            normal_mins += 1
        current += timedelta(minutes=1)

    cost = (peak_mins / 60 * peak_rate) + (normal_mins / 60 * normal_rate)
    return Decimal(str(round(cost, 2)))


# ==================== ANALYTICS ====================

def get_revenue_summary(params):
    period = params.get('period', 'today')
    # Use IST (UTC+5:30) for date calculations since users are in India
    now = datetime.utcnow() + timedelta(hours=5, minutes=30)
    today_str = now.strftime('%Y-%m-%d')

    if period == 'today':
        start = today_str
    elif period == 'week':
        start = (now - timedelta(days=7)).strftime('%Y-%m-%d')
    elif period == 'month':
        start = (now - timedelta(days=30)).strftime('%Y-%m-%d')
    else:
        start = '2020-01-01'

    if period == 'today':
        result = revenue_table.scan(
            FilterExpression=boto3.dynamodb.conditions.Attr('date').eq(today_str)
        )
    else:
        result = revenue_table.scan(
            FilterExpression=boto3.dynamodb.conditions.Attr('date').gte(start)
        )
    items = result.get('Items', [])
    total = sum(float(i.get('amount', 0)) for i in items)
    return resp(200, {'period': period, 'total_revenue': total, 'entries': len(items)})


def get_revenue_trends(params):
    days = int(params.get('days', 7))
    now = datetime.utcnow() + timedelta(hours=5, minutes=30)  # IST
    trends = []
    for i in range(days - 1, -1, -1):
        d = now - timedelta(days=i)
        date_str = d.strftime('%Y-%m-%d')
        result = revenue_table.scan(
            FilterExpression=boto3.dynamodb.conditions.Attr('date').eq(date_str)
        )
        total = sum(float(it.get('amount', 0)) for it in result.get('Items', []))
        trends.append({'date': date_str, 'label': d.strftime('%b %d'), 'revenue': total})
    return resp(200, {'trends': trends})


def record_revenue(zone_id, amount):
    """Record daily revenue entry (uses IST date)"""
    today = (datetime.utcnow() + timedelta(hours=5, minutes=30)).strftime('%Y-%m-%d')
    try:
        revenue_table.update_item(
            Key={'zoneId': zone_id, 'date': today},
            UpdateExpression='SET amount = if_not_exists(amount, :zero) + :amt, bookingCount = if_not_exists(bookingCount, :zero) + :one',
            ExpressionAttributeValues={':amt': Decimal(str(amount)), ':zero': Decimal('0'), ':one': 1}
        )
    except:
        pass


# ==================== WALLET ====================

def deduct_wallet(user_id, amount, reason):
    """Deduct from user's wallet balance — only deducts if balance is sufficient, never goes negative"""
    try:
        user_result = users_table.get_item(Key={'userId': user_id})
        if 'Item' in user_result:
            current_balance = float(user_result['Item'].get('walletBalance', 0))
            if current_balance <= 0:
                return
            actual_deduct = min(amount, Decimal(str(current_balance)))
            if actual_deduct > 0:
                now_ist = (datetime.utcnow() + timedelta(hours=5, minutes=30)).strftime('%Y-%m-%d %H:%M')
                users_table.update_item(
                    Key={'userId': user_id},
                    UpdateExpression='SET walletBalance = walletBalance - :amt, transactions = list_append(if_not_exists(transactions, :empty), :tx)',
                    ConditionExpression='walletBalance >= :amt',
                    ExpressionAttributeValues={
                        ':amt': actual_deduct,
                        ':empty': [],
                        ':tx': [{'id': f't{int(datetime.utcnow().timestamp())}', 'date': now_ist, 'type': 'debit', 'amount': float(actual_deduct), 'description': reason}],
                    }
                )
    except:
        pass


def credit_wallet(user_id, amount, reason):
    """Credit to user's wallet balance and record transaction"""
    try:
        now_ist = (datetime.utcnow() + timedelta(hours=5, minutes=30)).strftime('%Y-%m-%d %H:%M')
        users_table.update_item(
            Key={'userId': user_id},
            UpdateExpression='SET walletBalance = if_not_exists(walletBalance, :zero) + :amt, transactions = list_append(if_not_exists(transactions, :empty), :tx)',
            ExpressionAttributeValues={
                ':amt': amount,
                ':zero': Decimal('0'),
                ':empty': [],
                ':tx': [{'id': f't{int(datetime.utcnow().timestamp())}', 'date': now_ist, 'type': 'credit', 'amount': float(amount), 'description': reason}],
            }
        )
    except:
        pass


# ==================== SECURITY ====================

def create_security_alert(data):
    alert_id = f"SEC-{str(uuid.uuid4())[:8].upper()}"
    security_table.put_item(Item={
        'alertId': alert_id,
        'type': data.get('type', 'Other'),
        'zoneId': data.get('zone_id', ''),
        'slot': data.get('slot', ''),
        'description': data.get('description', ''),
        'priority': data.get('priority', 'Medium'),
        'status': 'Open',
        'reportedBy': data.get('reported_by', 'Admin'),
        'targetUser': data.get('target_user', ''),
        'category': 'security',
        'createdAt': datetime.utcnow().isoformat(),
    })

    # Send email notification to target user if specified
    target_user = data.get('target_user', '')
    if target_user and '@' in target_user:
        alert_type = data.get('type', 'Security Issue')
        description = data.get('description', '')
        priority = data.get('priority', 'Medium')
        zone_id = data.get('zone_id', '')

        details = f'''
        <p style="color: #444; font-size: 14px; margin-bottom: 20px;">A security notice has been reported regarding your parking activity. Please review the details below.</p>
        <table style="width: 100%; border-collapse: collapse; background: #fafafa; border-radius: 8px; overflow: hidden;">
            {email_detail_row('Alert ID', alert_id)}
            {email_detail_row('Type', alert_type)}
            {email_detail_row('Priority', f'<span style="color: {"#ff4444" if priority == "Critical" else "#ff6b35" if priority == "High" else "#ffc107"}; font-weight: 700;">{priority}</span>')}
            {email_detail_row('Zone', zone_id or 'N/A')}
            {email_detail_row('Details', description[:200] + ('...' if len(description) > 200 else ''))}
        </table>
        <div style="margin-top: 24px; padding: 16px; background: #fff3e0; border-radius: 8px; border-left: 4px solid #ff9800;">
            <p style="margin: 0; color: #e65100; font-size: 13px; font-weight: 600;">Please take action if required.</p>
            <p style="margin: 6px 0 0; color: #555; font-size: 12px;">If you believe this is an error, contact admin via the Help page in the app.</p>
        </div>
        '''
        html = email_template('Security Notice - Action Required', details)
        send_email(target_user, f'Security Notice: {alert_type} - {alert_id}', html)

    return resp(201, {'message': 'Alert created', 'alert_id': alert_id})


def get_security_alerts(params):
    user_id = params.get('user_id', '')
    if user_id:
        # Get alerts targeting this specific user OR reported by this user
        result = security_table.scan(
            FilterExpression=(
                boto3.dynamodb.conditions.Attr('targetUser').eq(user_id) |
                boto3.dynamodb.conditions.Attr('reportedBy').eq(user_id)
            )
        )
    else:
        result = security_table.scan()
    items = result.get('Items', [])
    for item in items:
        for k, v in item.items():
            if isinstance(v, Decimal):
                item[k] = float(v)
    return resp(200, {'alerts': items, 'count': len(items)})


def update_security_alert(data):
    alert_id = data.get('alert_id')
    new_status = data.get('status', 'Resolved')
    admin_note = data.get('note', '')
    if not alert_id:
        return resp(400, {'error': 'alert_id required'})

    # Get the alert first to find the user who reported it
    alert_result = security_table.get_item(Key={'alertId': alert_id})
    alert = alert_result.get('Item', {})

    security_table.update_item(
        Key={'alertId': alert_id},
        UpdateExpression='SET #s = :status, resolvedAt = :now, adminNote = :note',
        ExpressionAttributeNames={'#s': 'status'},
        ExpressionAttributeValues={':status': new_status, ':now': datetime.utcnow().isoformat(), ':note': admin_note}
    )

    # Send resolution email to the user who reported it
    reported_by = alert.get('reportedBy', '')
    if reported_by and '@' in reported_by and new_status in ('Resolved', 'Closed'):
        alert_type = alert.get('type', 'Request')
        description = alert.get('description', 'No details provided')

        details = f'''
        <p style="color: #444; font-size: 14px; margin-bottom: 20px;">Your request has been reviewed and resolved by the admin team.</p>
        <table style="width: 100%; border-collapse: collapse; background: #fafafa; border-radius: 8px; overflow: hidden;">
            {email_detail_row('Request ID', alert_id)}
            {email_detail_row('Type', alert_type)}
            {email_detail_row('Your Issue', description[:100] + ('...' if len(description) > 100 else ''))}
            {email_detail_row('Status', f'<span style="color: #4caf50; font-weight: 700;">{new_status}</span>')}
            {email_detail_row('Admin Note', admin_note or 'Issue has been addressed.')}
        </table>
        <div style="margin-top: 24px; padding: 16px; background: #e8f5e9; border-radius: 8px; border-left: 4px solid #4caf50;">
            <p style="margin: 0; color: #2e7d32; font-size: 13px; font-weight: 600;">Your request has been resolved.</p>
            <p style="margin: 6px 0 0; color: #555; font-size: 12px;">If you still need help, submit a new request from the Help page in the app.</p>
        </div>
        '''
        html = email_template('Your Request Has Been Resolved', details)
        send_email(reported_by, f'Request Resolved - {alert_id}', html)

    return resp(200, {'message': f'Alert {alert_id} updated to {new_status}'})

# ==================== HELP ====================

def create_help_request(data):
    request_id = f"HLP-{str(uuid.uuid4())[:6].upper()}"
    item = {
        'requestId': request_id,
        'userId': data.get('user_id', ''),
        'issueType': data.get('issue_type', 'other'),
        'description': data.get('description', ''),
        'urgency': data.get('urgency', 'medium'),
        'status': 'Open',
        'createdAt': datetime.utcnow().isoformat(),
    }
    # Store in SecurityAlerts table with type 'help_request' (reusing existing table)
    security_table.put_item(Item={
        'alertId': request_id,
        'type': f"Help: {data.get('issue_type', 'other')}",
        'zoneId': '',
        'slot': '',
        'description': data.get('description', ''),
        'priority': 'High' if data.get('urgency') == 'high' else 'Medium',
        'status': 'Open',
        'reportedBy': data.get('user_id', 'User'),
        'category': 'help_request',
        'createdAt': datetime.utcnow().isoformat(),
    })
    return resp(201, {'message': 'Help request submitted', 'request_id': request_id})


# ==================== USERS ====================

def get_user(params):
    user_id = params.get('user_id')
    if not user_id:
        return resp(400, {'error': 'user_id required'})

    # Return all users for admin
    if user_id == 'all':
        result = users_table.scan()
        users = result.get('Items', [])
        for u in users:
            for k, v in u.items():
                if isinstance(v, Decimal):
                    u[k] = float(v)
        return resp(200, {'users': users, 'count': len(users)})

    result = users_table.get_item(Key={'userId': user_id})
    if 'Item' not in result:
        # Auto-create user on first access (Cognito user exists but not in DynamoDB yet)
        new_user = {
            'userId': user_id,
            'email': user_id,
            'name': '',
            'role': 'user',
            'walletBalance': Decimal('0'),
            'totalBookings': Decimal('0'),
            'loyaltyPoints': Decimal('0'),
            'vehicles': [],
            'transactions': [],
            'created_at': datetime.utcnow().isoformat()
        }
        users_table.put_item(Item=new_user)
        result = users_table.get_item(Key={'userId': user_id})
    item = result['Item']
    for k, v in item.items():
        if isinstance(v, Decimal):
            item[k] = float(v)
    return resp(200, {'user': item})


def update_user(data):
    user_id = data.get('user_id')
    if not user_id:
        return resp(400, {'error': 'user_id required'})
    updates = []
    values = {}
    names = {}

    # Simple string fields
    for field in ['name', 'email', 'phone', 'role', 'department', 'parkingPreference']:
        if field in data:
            safe_key = f'#{field}'
            names[safe_key] = field
            updates.append(f'{safe_key} = :{field}')
            values[f':{field}'] = data[field]

    # Complex fields (lists, objects)
    if 'vehicles' in data:
        updates.append('vehicles = :vehicles')
        values[':vehicles'] = data['vehicles']

    if 'preferences' in data:
        updates.append('preferences = :preferences')
        values[':preferences'] = data['preferences']

    # Add funds to wallet
    if 'add_funds' in data:
        fund_amount = Decimal(str(data['add_funds']))
        credit_wallet(user_id, fund_amount, f'Funds added: ₹{data["add_funds"]}')
        return resp(200, {'message': f'₹{data["add_funds"]} added to wallet'})

    if not updates:
        return resp(400, {'error': 'No fields to update'})

    update_params = {
        'Key': {'userId': user_id},
        'UpdateExpression': 'SET ' + ', '.join(updates),
        'ExpressionAttributeValues': values
    }
    if names:
        update_params['ExpressionAttributeNames'] = names

    users_table.update_item(**update_params)
    return resp(200, {'message': 'User updated'})


# ==================== EVENTBRIDGE HANDLERS ====================

def check_noshow():
    """No-show policy:
    - Within 30 min: User can still enter, no extra charge
    - 30 min to 50% of booking time: User can still enter, pays full booking cost (already paid)
    - After 50% of booking time: Auto-cancel, user pays per-minute for the time slot was held

    No fixed penalty — user pays proportionally for wasted time.
    """
    now = datetime.utcnow()

    result = bookings_table.scan(
        FilterExpression=boto3.dynamodb.conditions.Attr('status').eq('confirmed') &
                         boto3.dynamodb.conditions.Attr('entryScanned').eq(False)
    )
    cancelled = 0
    for booking in result.get('Items', []):
        try:
            start = datetime.fromisoformat(booking['startTime'].replace('Z', '').split('+')[0])
            end = datetime.fromisoformat(booking['endTime'].replace('Z', '').split('+')[0])

            # Calculate 50% of total booking duration
            total_duration_mins = (end - start).total_seconds() / 60
            noshow_threshold_mins = total_duration_mins * 0.5

            # Time elapsed since booking start
            mins_since_start = (now - start).total_seconds() / 60

            # Only auto-cancel after 50% of booking time has passed
            if mins_since_start > noshow_threshold_mins:
                # Calculate per-minute charge for the time the slot was held
                zone_result = parking_zones_table.get_item(Key={'zoneId': booking['zoneId'], 'slotId': 'default'})
                zone = zone_result.get('Item', {})
                hourly_rate = float(zone.get('hourly_rate', 30))
                per_minute_rate = hourly_rate / 60

                # User pays for the time slot was held (start to now)
                held_minutes = mins_since_start
                held_charge = Decimal(str(round(held_minutes * per_minute_rate, 2)))

                # Original booking cost
                original_cost = Decimal(str(booking.get('cost', booking.get('amount', 0))))

                # Refund difference: user already paid full booking, refund what they don't owe
                refund_amount = max(Decimal('0'), original_cost - held_charge)

                bookings_table.update_item(
                    Key={'bookingId': booking['bookingId'], 'userId': booking['userId']},
                    UpdateExpression='SET #s = :status, cancelledAt = :now, noshowCharge = :charge, noshowRefund = :refund',
                    ExpressionAttributeNames={'#s': 'status'},
                    ExpressionAttributeValues={
                        ':status': 'no-show',
                        ':now': now.isoformat(),
                        ':charge': held_charge,
                        ':refund': refund_amount,
                    }
                )

                # Free slot
                parking_zones_table.update_item(
                    Key={'zoneId': booking['zoneId'], 'slotId': 'default'},
                    UpdateExpression='SET available_slots = available_slots + :one',
                    ExpressionAttributeValues={':one': 1}
                )

                # Credit refund to wallet (partial refund for unused time)
                if refund_amount > 0:
                    credit_wallet(booking['userId'], refund_amount, f'No-show partial refund: {booking["bookingId"]}')

                record_penalty(booking['userId'], booking['bookingId'], 'no-show', float(held_charge), f'Charged for {int(held_minutes)} min slot was held')
                notify_waitlist(booking['zoneId'])

                # Send no-show email to user
                user_email = booking['userId'] if '@' in booking['userId'] else ''
                if user_email:
                    zone_name = booking.get('zoneName', booking.get('zoneId', ''))
                    # Custom email for new policy
                    details = f'''
                    <p style="color: #444; font-size: 14px; margin-bottom: 20px;">Your booking has been automatically cancelled because you did not scan your QR code at the entry gate within the allowed time.</p>
                    <table style="width: 100%; border-collapse: collapse; background: #fafafa; border-radius: 8px; overflow: hidden;">
                        {email_detail_row('Booking ID', booking['bookingId'])}
                        {email_detail_row('Zone', zone_name)}
                        {email_detail_row('Slot Held For', f'{int(held_minutes)} minutes')}
                        {email_detail_row('Charge (per-minute)', f'₹{float(held_charge)}')}
                        {email_detail_row('Refund to Wallet', f'<span style="color: #4caf50;">₹{float(refund_amount)}</span>' if refund_amount > 0 else 'None')}
                    </table>
                    <div style="margin-top: 24px; padding: 16px; background: #fff8e1; border-radius: 8px; border-left: 4px solid #ffc107;">
                        <p style="margin: 0; color: #f57f17; font-size: 13px; font-weight: 600;">Your slot has been released.</p>
                        <p style="margin: 6px 0 0; color: #555; font-size: 12px;">You were charged ₹{per_minute_rate:.2f}/min for the {int(held_minutes)} minutes the slot was reserved for you. The remaining amount has been refunded to your wallet.</p>
                    </div>
                    '''
                    html = email_template('Parking Booking Cancelled (No-Show)', details, 'To avoid charges, please cancel your booking in advance if you cannot make it.')
                    send_email(user_email, f'Booking Cancelled - {booking["bookingId"]}', html)

                cancelled += 1
        except Exception as e:
            print(f"Error processing noshow for {booking.get('bookingId')}: {e}")

    return resp(200, {'message': f'No-show check: {cancelled} cancelled'})


def check_overstay():
    """Check for active bookings past end time"""
    now = datetime.utcnow()
    penalty_config = get_penalty_config()
    overstay_rate = penalty_config['overstay_per_hour']

    result = bookings_table.scan(
        FilterExpression=boto3.dynamodb.conditions.Attr('status').eq('checked-in') &
                         boto3.dynamodb.conditions.Attr('exitScanned').eq(False)
    )
    overstay_count = 0
    for booking in result.get('Items', []):
        end = datetime.fromisoformat(booking['endTime'].replace('Z', '').split('+')[0])
        if now > end:
            mins_over = (now - end).total_seconds() / 60
            penalty = Decimal(str(round(mins_over / 60 * float(overstay_rate), 2)))
            bookings_table.update_item(
                Key={'bookingId': booking['bookingId'], 'userId': booking['userId']},
                UpdateExpression='SET overstayPenalty = :pen, overstayMinutes = :mins',
                ExpressionAttributeValues={':pen': penalty, ':mins': Decimal(str(round(mins_over)))}
            )

            # Send overstay email (only once when first detected, check if already notified)
            if not booking.get('overstayNotified'):
                user_email = booking['userId'] if '@' in booking['userId'] else ''
                if user_email:
                    zone_name = booking.get('zoneName', booking.get('zoneId', ''))
                    send_overstay_penalty_email(user_email, booking['bookingId'], zone_name, booking['endTime'], float(penalty))
                bookings_table.update_item(
                    Key={'bookingId': booking['bookingId'], 'userId': booking['userId']},
                    UpdateExpression='SET overstayNotified = :t',
                    ExpressionAttributeValues={':t': True}
                )

            overstay_count += 1
    return resp(200, {'message': f'Overstay check: {overstay_count} found'})


# ==================== EMAIL ====================

def email_template(title, content_html, footer_note=''):
    """Generate a styled HTML email template"""
    return f'''
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 600px; margin: 0 auto; background: #ffffff; border-radius: 12px; overflow: hidden; border: 1px solid #e0e0e0;">
        <div style="background: linear-gradient(135deg, #1a237e 0%, #0097a7 100%); padding: 24px 32px; text-align: center;">
            <h1 style="color: #ffffff; margin: 0; font-size: 20px;">&#x1f17f;&#xfe0f; PARK SYNC</h1>
            <p style="color: rgba(255,255,255,0.8); margin: 4px 0 0; font-size: 12px; letter-spacing: 2px;">PARKING MANAGEMENT</p>
        </div>
        <div style="padding: 32px;">
            <h2 style="color: #1a237e; margin: 0 0 16px; font-size: 18px;">{title}</h2>
            {content_html}
        </div>
        {f'<div style="padding: 16px 32px; background: #f5f5f5; border-top: 1px solid #e0e0e0;"><p style="color: #666; font-size: 12px; margin: 0;">{footer_note}</p></div>' if footer_note else ''}
    </div>
    '''


def email_detail_row(label, value):
    """Generate a detail row for email"""
    return f'<tr><td style="padding: 8px 12px; color: #666; font-size: 13px; border-bottom: 1px solid #f0f0f0;">{label}</td><td style="padding: 8px 12px; font-weight: 600; color: #333; font-size: 13px; border-bottom: 1px solid #f0f0f0;">{value}</td></tr>'


def send_booking_confirmation_email(email, booking_id, zone_name, slot_number, start_time, end_time, cost):
    """Send styled booking confirmation email with QR code"""
    # Format times for display
    try:
        start_dt = datetime.fromisoformat(start_time.replace('Z', '').split('+')[0])
        end_dt = datetime.fromisoformat(end_time.replace('Z', '').split('+')[0])
        start_display = start_dt.strftime('%d-%m-%Y %I:%M %p IST')
        end_display = end_dt.strftime('%d-%m-%Y %I:%M %p IST')
        duration_hrs = round((end_dt - start_dt).total_seconds() / 3600, 1)
        duration_text = f'{int(duration_hrs)} hour{"s" if duration_hrs != 1 else ""}' if duration_hrs == int(duration_hrs) else f'{duration_hrs} hours'
    except:
        start_display = start_time
        end_display = end_time
        duration_text = '-'

    # Generate QR code URL using public API (contains booking JSON data)
    import urllib.parse
    qr_data = json.dumps({"bookingId": booking_id, "userId": email, "validFrom": start_time, "validTo": end_time})
    qr_encoded = urllib.parse.quote(qr_data)
    qr_image_url = f'https://api.qrserver.com/v1/create-qr-code/?size=200x200&data={qr_encoded}'

    details = f'''
    <p style="color: #444; font-size: 14px; margin-bottom: 20px;">Your parking slot has been booked successfully.</p>
    <table style="width: 100%; border-collapse: collapse; background: #fafafa; border-radius: 8px; overflow: hidden;">
        {email_detail_row('Booking ID', booking_id)}
        {email_detail_row('Zone', zone_name)}
        {email_detail_row('Slot Number', slot_number)}
        {email_detail_row('Start Time', start_display)}
        {email_detail_row('End Time', end_display)}
        {email_detail_row('Duration', duration_text)}
        {email_detail_row('Cost', f'₹{cost}')}
    </table>

    <!-- QR Code -->
    <div style="margin-top: 24px; text-align: center; padding: 20px; background: #ffffff; border: 2px solid #e0e0e0; border-radius: 12px;">
        <p style="margin: 0 0 12px; color: #1a237e; font-size: 14px; font-weight: 700;">Your QR Pass</p>
        <img src="{qr_image_url}" alt="QR Code" style="width: 200px; height: 200px; border: 4px solid #1a237e; border-radius: 8px;" />
        <p style="margin: 12px 0 0; color: #666; font-size: 12px;">Scan this QR code at the entry & exit gate</p>
        <p style="margin: 4px 0 0; color: #999; font-size: 11px;">Booking ID: {booking_id}</p>
    </div>

    <div style="margin-top: 20px; padding: 16px; background: #e3f2fd; border-radius: 8px; border-left: 4px solid #1a237e;">
        <p style="margin: 0; color: #1a237e; font-size: 13px; font-weight: 600;">How to use:</p>
        <p style="margin: 6px 0 0; color: #555; font-size: 12px;">1. Show this QR code at the parking entry gate scanner</p>
        <p style="margin: 4px 0 0; color: #555; font-size: 12px;">2. Use the same QR to scan at exit when leaving</p>
        <p style="margin: 4px 0 0; color: #555; font-size: 12px;">3. QR is also available in the app → My Bookings → View QR</p>
    </div>

    <!-- Policy Reminder Section -->
    <div style="margin-top: 24px; padding: 20px; background: #f5f5f5; border-radius: 8px;">
        <p style="margin: 0 0 12px; color: #333; font-size: 13px; font-weight: 700;">Important Policies to Remember:</p>

        <p style="margin: 0 0 8px; color: #555; font-size: 12px;"><strong style="color: #4caf50;">Early Arrival:</strong> You can enter up to 15 minutes before your start time for free. Arriving earlier than 15 min will incur per-minute charges at the zone rate.</p>

        <p style="margin: 0 0 8px; color: #555; font-size: 12px;"><strong style="color: #f44336;">No-Show:</strong> If you don't scan your QR at the entry gate within 50% of your booking duration ({int(duration_hrs * 30)} min), your booking will be auto-cancelled. You'll be charged per-minute for the time the slot was held, and the rest will be refunded.</p>

        <p style="margin: 0 0 8px; color: #555; font-size: 12px;"><strong style="color: #1a237e;">Extend Booking:</strong> Need more time? Open the app → QR Pass → Extend Booking. Extension is charged per-minute at the zone rate and deducted from your wallet immediately.</p>

        <p style="margin: 0 0 8px; color: #555; font-size: 12px;"><strong style="color: #ff9800;">Overstay:</strong> If you stay beyond your booked end time without extending, an overstay penalty is charged per minute. You'll receive a reminder email 15 minutes before your time ends with options to exit or extend.</p>

        <p style="margin: 0; color: #555; font-size: 12px;"><strong style="color: #7b1fa2;">Cancellation:</strong> More than 2 hrs before → 85% refund | 1-2 hrs → 60% | 30 min-1 hr → 30% | Less than 30 min → No refund.</p>
    </div>
    '''
    footer = 'You will receive a reminder email 15 minutes before your booking ends with options to exit or extend.'
    html = email_template('Parking Booking Confirmed', details, footer)
    send_email(email, f'Booking Confirmed - {booking_id}', html)


def send_overstay_penalty_email(email, booking_id, zone_name, end_time, penalty_amount):
    """Send overstay penalty notification email"""
    try:
        end_dt = datetime.fromisoformat(end_time.replace('Z', '').split('+')[0])
        end_display = end_dt.strftime('%d-%m-%Y %I:%M %p IST')
    except:
        end_display = end_time

    penalty_config = get_penalty_config()
    overstay_rate = float(penalty_config['overstay_per_hour'])

    details = f'''
    <p style="color: #444; font-size: 14px; margin-bottom: 20px;">You have exceeded your parking time. A penalty has been applied.</p>
    <table style="width: 100%; border-collapse: collapse; background: #fafafa; border-radius: 8px; overflow: hidden;">
        {email_detail_row('Booking ID', booking_id)}
        {email_detail_row('Zone', zone_name)}
        {email_detail_row('End Time', end_display)}
        {email_detail_row('Penalty Amount', f'<span style="color: #f44336; font-weight: 700;">₹{penalty_amount}</span>')}
    </table>
    <div style="margin-top: 24px; padding: 16px; background: #fff3e0; border-radius: 8px; border-left: 4px solid #ff9800;">
        <p style="margin: 0; color: #e65100; font-size: 13px; font-weight: 600;">Please exit immediately to avoid further charges.</p>
        <p style="margin: 6px 0 0; color: #555; font-size: 12px;">Overstay penalty: ₹{round(overstay_rate/60, 2)}/min (₹{overstay_rate}/hr). Charged per minute beyond your booked end time.</p>
    </div>
    '''
    html = email_template('Overstay Penalty Applied', details)
    send_email(email, f'Overstay Penalty - ₹{penalty_amount}', html)


def send_expiry_reminder_email(email, booking_id, zone_name, end_time, minutes_left, hourly_rate=30):
    """Send booking expiry reminder email with extend options and overstay warning"""
    try:
        end_dt = datetime.fromisoformat(end_time.replace('Z', '').split('+')[0])
        end_display = end_dt.strftime('%d-%m-%Y %I:%M %p IST')
    except:
        end_display = end_time

    # Calculate per-minute rate for extension pricing
    per_min = round(hourly_rate / 60, 2)

    details = f'''
    <p style="color: #444; font-size: 14px; margin-bottom: 20px;">Your parking booking expires in <strong>{minutes_left} minutes</strong>. Please choose one of the following:</p>

    <table style="width: 100%; border-collapse: collapse; background: #fafafa; border-radius: 8px; overflow: hidden;">
        {email_detail_row('Booking ID', booking_id)}
        {email_detail_row('Zone', zone_name)}
        {email_detail_row('Expires At', end_display)}
    </table>

    <!-- Option 1: Exit on time -->
    <div style="margin-top: 24px; padding: 16px; background: #e8f5e9; border-radius: 8px; border-left: 4px solid #4caf50;">
        <p style="margin: 0; color: #2e7d32; font-size: 14px; font-weight: 700;">Option 1: Exit on time</p>
        <p style="margin: 6px 0 0; color: #555; font-size: 12px;">Drive to the exit gate and scan your QR code before your booking ends. No extra charges.</p>
    </div>

    <!-- Option 2: Extend -->
    <div style="margin-top: 12px; padding: 16px; background: #e3f2fd; border-radius: 8px; border-left: 4px solid #1a237e;">
        <p style="margin: 0; color: #1a237e; font-size: 14px; font-weight: 700;">Option 2: Extend your booking</p>
        <p style="margin: 6px 0 0; color: #555; font-size: 12px;">Open the app → My Bookings → View QR → Click "Extend Booking"</p>
        <table style="width: 100%; margin-top: 10px; border-collapse: collapse;">
            <tr style="background: rgba(26,35,126,0.05);">
                <td style="padding: 6px 10px; font-size: 12px; color: #333;">+15 min</td>
                <td style="padding: 6px 10px; font-size: 12px; font-weight: 600; color: #1a237e; text-align: right;">₹{round(15 * per_min)}</td>
            </tr>
            <tr>
                <td style="padding: 6px 10px; font-size: 12px; color: #333;">+30 min</td>
                <td style="padding: 6px 10px; font-size: 12px; font-weight: 600; color: #1a237e; text-align: right;">₹{round(30 * per_min)}</td>
            </tr>
            <tr style="background: rgba(26,35,126,0.05);">
                <td style="padding: 6px 10px; font-size: 12px; color: #333;">+1 hour</td>
                <td style="padding: 6px 10px; font-size: 12px; font-weight: 600; color: #1a237e; text-align: right;">₹{round(60 * per_min)}</td>
            </tr>
            <tr>
                <td style="padding: 6px 10px; font-size: 12px; color: #333;">+2 hours</td>
                <td style="padding: 6px 10px; font-size: 12px; font-weight: 600; color: #1a237e; text-align: right;">₹{round(120 * per_min)}</td>
            </tr>
        </table>
        <p style="margin: 8px 0 0; color: #888; font-size: 11px;">Rate: ₹{per_min}/min (₹{hourly_rate}/hr). Deducted from your wallet.</p>
    </div>

    <!-- Warning: Overstay -->
    <div style="margin-top: 12px; padding: 16px; background: #fce4ec; border-radius: 8px; border-left: 4px solid #f44336;">
        <p style="margin: 0; color: #c62828; font-size: 14px; font-weight: 700;">If you don't exit or extend:</p>
        <p style="margin: 6px 0 0; color: #555; font-size: 12px;">Overstay penalty of <strong>₹{round(float(get_penalty_config()['overstay_per_hour'])/60, 2)}/min</strong> (₹{get_penalty_config()['overstay_per_hour']}/hr) will be charged per minute to your wallet.</p>
    </div>
    '''
    html = email_template('Parking Time Expiring Soon', details, 'This is an automated reminder. Please take action within the next 15 minutes.')
    send_email(email, f'⏰ Parking expires in {minutes_left} min — Exit or Extend?', html)


def send_email(to_email, subject, body_html):
    try:
        ses_client.send_email(
            Source=SENDER_EMAIL,
            Destination={'ToAddresses': [to_email]},
            Message={
                'Subject': {'Data': subject},
                'Body': {'Html': {'Data': body_html}}
            }
        )
    except Exception as e:
        print(f"Email failed: {e}")


# ==================== WAITLIST CONFIRM ====================

def confirm_waitlist(data):
    """User confirms the offered slot from waitlist"""
    zone_id = data.get('zone_id')
    user_id = data.get('user_id')
    if not zone_id or not user_id:
        return resp(400, {'error': 'zone_id and user_id required'})

    # Find the user's offered entry
    result = waitlist_table.query(
        KeyConditionExpression=boto3.dynamodb.conditions.Key('zoneId').eq(zone_id),
        FilterExpression=boto3.dynamodb.conditions.Attr('userId').eq(user_id) &
                         boto3.dynamodb.conditions.Attr('status').eq('offered')
    )
    items = result.get('Items', [])
    if not items:
        return resp(400, {'error': 'No active slot offer. It may have expired.'})

    entry = items[0]

    # Check if offer expired (5 min window)
    offered_at = entry.get('offeredAt', '')
    if offered_at:
        offer_time = datetime.fromisoformat(offered_at.replace('Z', '').split('+')[0])
        if datetime.utcnow() - offer_time > timedelta(minutes=5):
            waitlist_table.update_item(
                Key={'zoneId': zone_id, 'timestamp': entry['timestamp']},
                UpdateExpression='SET #s = :expired',
                ExpressionAttributeNames={'#s': 'status'},
                ExpressionAttributeValues={':expired': 'expired'}
            )
            return resp(400, {'error': 'Offer expired. Back in queue.'})

    # Find available slot
    slots = parking_zones_table.query(
        KeyConditionExpression=boto3.dynamodb.conditions.Key('zoneId').eq(zone_id) &
                              boto3.dynamodb.conditions.Key('slotId').begins_with('slot-'),
        FilterExpression=boto3.dynamodb.conditions.Attr('status').eq('available'),
        Limit=1
    )
    if not slots.get('Items'):
        return resp(409, {'error': 'Slot no longer available'})

    slot = slots['Items'][0]
    booking_id = f"BK-WL-{str(uuid.uuid4())[:8].upper()}"
    now = datetime.utcnow()

    # Create booking (2 hour default for waitlist)
    start_time = now.isoformat()
    end_time = (now + timedelta(hours=2)).isoformat()
    cost = calculate_cost(zone_id, start_time, end_time)

    # Mark slot occupied
    parking_zones_table.update_item(
        Key={'zoneId': zone_id, 'slotId': slot['slotId']},
        UpdateExpression='SET #s = :occ, bookingId = :bid',
        ExpressionAttributeNames={'#s': 'status'},
        ExpressionAttributeValues={':occ': 'occupied', ':bid': booking_id}
    )

    # Create booking
    bookings_table.put_item(Item={
        'bookingId': booking_id, 'userId': user_id,
        'zoneId': zone_id, 'slotId': slot['slotId'],
        'startTime': start_time, 'endTime': end_time,
        'cost': cost, 'status': 'confirmed',
        'entryScanned': False, 'exitScanned': False,
        'source': 'waitlist', 'createdAt': now.isoformat(),
    })

    # Remove from waitlist
    waitlist_table.delete_item(
        Key={'zoneId': zone_id, 'timestamp': entry['timestamp']}
    )

    # Deduct wallet
    deduct_wallet(user_id, cost, f'Waitlist booking {booking_id}')

    return resp(200, {
        'message': 'Booking confirmed from waitlist!',
        'booking_id': booking_id,
        'zone_id': zone_id,
        'slot_id': slot['slotId'],
        'cost': float(cost),
    })


# ==================== EXTEND BOOKING ====================

def extend_booking(data):
    """Extend an active booking's end time. Charged per-minute at zone rate."""
    booking_id = data.get('booking_id')
    extend_minutes = int(data.get('extend_minutes', 60))

    if not booking_id:
        return resp(400, {'error': 'booking_id required'})
    if extend_minutes < 15:
        return resp(400, {'error': 'Minimum extension is 15 minutes'})
    if extend_minutes > 480:
        return resp(400, {'error': 'Maximum extension is 8 hours'})

    # Find booking
    result = bookings_table.query(
        KeyConditionExpression=boto3.dynamodb.conditions.Key('bookingId').eq(booking_id)
    )
    if not result.get('Items'):
        return resp(404, {'error': 'Booking not found'})

    booking = result['Items'][0]
    if booking['status'] not in ('confirmed', 'checked-in'):
        return resp(400, {'error': f'Cannot extend. Status: {booking["status"]}'})

    current_end = datetime.fromisoformat(booking['endTime'].replace('Z', '').split('+')[0])
    new_end = current_end + timedelta(minutes=extend_minutes)

    # Calculate extra cost — per-minute charge based on zone hourly rate
    extra_cost = calculate_cost(booking['zoneId'], current_end.isoformat(), new_end.isoformat())

    # If pricing rules don't exist, fall back to per-minute from zone hourly_rate
    if extra_cost == Decimal('0'):
        zone_result = parking_zones_table.get_item(Key={'zoneId': booking['zoneId'], 'slotId': 'default'})
        zone = zone_result.get('Item', {})
        hourly_rate = float(zone.get('hourly_rate', 30))
        per_minute_rate = hourly_rate / 60
        extra_cost = Decimal(str(round(extend_minutes * per_minute_rate, 2)))

    # Update booking end time
    bookings_table.update_item(
        Key={'bookingId': booking['bookingId'], 'userId': booking['userId']},
        UpdateExpression='SET endTime = :end, cost = cost + :extra, extended = :t, extendedMinutes = if_not_exists(extendedMinutes, :zero) + :mins',
        ExpressionAttributeValues={
            ':end': new_end.isoformat(),
            ':extra': extra_cost,
            ':t': True,
            ':mins': extend_minutes,
            ':zero': 0,
        }
    )

    # Deduct extra cost from wallet
    deduct_wallet(booking['userId'], extra_cost, f'Extend booking {booking_id} (+{extend_minutes} min)')

    # Send extension confirmation email
    user_email = booking['userId'] if '@' in booking['userId'] else ''
    if user_email:
        zone_name = booking.get('zoneName', booking.get('zoneId', ''))
        try:
            new_end_display = new_end.strftime('%d-%m-%Y %I:%M %p IST')
        except:
            new_end_display = new_end.isoformat()

        details = f'''
        <p style="color: #444; font-size: 14px; margin-bottom: 20px;">Your parking booking has been extended successfully.</p>
        <table style="width: 100%; border-collapse: collapse; background: #fafafa; border-radius: 8px; overflow: hidden;">
            {email_detail_row('Booking ID', booking_id)}
            {email_detail_row('Zone', zone_name)}
            {email_detail_row('Extended By', f'{extend_minutes} minutes')}
            {email_detail_row('New End Time', new_end_display)}
            {email_detail_row('Extension Cost', f'₹{float(extra_cost)}')}
        </table>
        <div style="margin-top: 24px; padding: 16px; background: #e8f5e9; border-radius: 8px; border-left: 4px solid #4caf50;">
            <p style="margin: 0; color: #2e7d32; font-size: 13px; font-weight: 600;">Your booking is now valid until {new_end_display}</p>
            <p style="margin: 6px 0 0; color: #555; font-size: 12px;">Extension cost has been deducted from your wallet.</p>
        </div>
        '''
        html = email_template('Booking Extended', details)
        send_email(user_email, f'Booking Extended - {booking_id}', html)

    return resp(200, {
        'message': f'Booking extended by {extend_minutes} minutes',
        'booking_id': booking_id,
        'new_end_time': new_end.isoformat(),
        'extra_cost': float(extra_cost),
        'extend_minutes': extend_minutes,
    })


# ==================== PENALTY RECORDING ====================

def record_penalty(user_id, booking_id, penalty_type, amount, reason):
    """Write penalty to Penalties table for admin visibility"""
    timestamp = int(datetime.utcnow().timestamp())
    penalties_table.put_item(Item={
        'userId': user_id,
        'timestamp': timestamp,
        'bookingId': booking_id,
        'type': penalty_type,
        'amount': Decimal(str(amount)),
        'reason': reason,
        'createdAt': datetime.utcnow().isoformat(),
    })


# ==================== BOOKING REMINDERS (EventBridge) ====================

def send_booking_reminders():
    """Send reminders:
    1. For bookings starting soon (not yet entered) — "Head to parking"
    2. For active bookings ending soon (checked-in) — "Exit or Extend" with pricing
    """
    now = datetime.utcnow()
    sent = 0

    # --- PART 1: Arrival reminders (booking starts in 15 min, not yet entered) ---
    try:
        upcoming = bookings_table.scan(
            FilterExpression=boto3.dynamodb.conditions.Attr('status').eq('confirmed') &
                             boto3.dynamodb.conditions.Attr('entryScanned').eq(False)
        )
        for booking in upcoming.get('Items', []):
            try:
                start = datetime.fromisoformat(booking['startTime'].replace('Z', '').split('+')[0])
                diff_mins = (start - now).total_seconds() / 60

                # 15 min before start — "Head to parking"
                if 13 <= diff_mins <= 17 and not booking.get('arrivalReminderSent'):
                    user_email = booking['userId'] if '@' in booking['userId'] else ''
                    if not user_email:
                        user = users_table.get_item(Key={'userId': booking['userId']}).get('Item', {})
                        user_email = user.get('email', '')
                    if user_email:
                        zone_name = booking.get('zoneName', booking.get('zoneId', ''))
                        slot = booking.get('slotNumber', booking.get('slot', '-'))
                        try:
                            start_display = start.strftime('%I:%M %p')
                        except:
                            start_display = booking['startTime']

                        details = f'''
                        <p style="color: #444; font-size: 14px; margin-bottom: 20px;">Your parking booking starts in <strong>15 minutes</strong>. Head to the parking now!</p>
                        <table style="width: 100%; border-collapse: collapse; background: #fafafa; border-radius: 8px; overflow: hidden;">
                            {email_detail_row('Booking ID', booking['bookingId'])}
                            {email_detail_row('Zone', zone_name)}
                            {email_detail_row('Slot', f'#{slot}')}
                            {email_detail_row('Start Time', start_display)}
                        </table>
                        <div style="margin-top: 24px; padding: 16px; background: #e3f2fd; border-radius: 8px; border-left: 4px solid #1a237e;">
                            <p style="margin: 0; color: #1a237e; font-size: 13px; font-weight: 600;">Scan your QR code at the entry gate.</p>
                            <p style="margin: 6px 0 0; color: #555; font-size: 12px;">If you don't enter within 50% of your booking time, your booking will be auto-cancelled and you'll be charged per-minute for the time the slot was held.</p>
                        </div>
                        '''
                        html = email_template('Time to Head to Parking!', details)
                        send_email(user_email, f'🚗 Booking starts in 15 min — {zone_name}', html)
                        bookings_table.update_item(
                            Key={'bookingId': booking['bookingId'], 'userId': booking['userId']},
                            UpdateExpression='SET arrivalReminderSent = :t',
                            ExpressionAttributeValues={':t': True}
                        )
                        sent += 1
            except:
                pass
    except:
        pass

    # --- PART 2: Expiry reminders (booking ends in 15 min, already checked-in) ---
    try:
        active = bookings_table.scan(
            FilterExpression=boto3.dynamodb.conditions.Attr('status').eq('checked-in') &
                             boto3.dynamodb.conditions.Attr('exitScanned').eq(False)
        )
        for booking in active.get('Items', []):
            try:
                end = datetime.fromisoformat(booking['endTime'].replace('Z', '').split('+')[0])
                mins_until_end = (end - now).total_seconds() / 60

                # 15 min before end — "Exit or Extend"
                if 13 <= mins_until_end <= 17 and not booking.get('expiryReminderSent'):
                    user_email = booking['userId'] if '@' in booking['userId'] else ''
                    if not user_email:
                        user = users_table.get_item(Key={'userId': booking['userId']}).get('Item', {})
                        user_email = user.get('email', '')
                    if user_email:
                        zone_name = booking.get('zoneName', booking.get('zoneId', ''))
                        # Get zone hourly rate
                        hourly_rate = 30
                        try:
                            zone_result = parking_zones_table.get_item(Key={'zoneId': booking['zoneId'], 'slotId': 'default'})
                            zone = zone_result.get('Item', {})
                            hourly_rate = float(zone.get('hourly_rate', 30))
                        except:
                            pass

                        send_expiry_reminder_email(user_email, booking['bookingId'], zone_name, booking['endTime'], 15, hourly_rate)
                        bookings_table.update_item(
                            Key={'bookingId': booking['bookingId'], 'userId': booking['userId']},
                            UpdateExpression='SET expiryReminderSent = :t',
                            ExpressionAttributeValues={':t': True}
                        )
                        sent += 1
            except:
                pass
    except:
        pass

    return resp(200, {'message': f'Sent {sent} reminders'})
