#!/usr/bin/env python3
"""
Local runner for lambda_function.py

Usage:
  python run_local.py                           # Interactive menu
  python run_local.py GET /zones                # Quick call with method + path
  python run_local.py POST /bookings '{"zone_id":"abc","user_id":"u1","start_time":"2025-01-01T10:00:00","end_time":"2025-01-01T12:00:00"}'

Requirements:
  - AWS credentials configured (e.g. via `aws configure` or environment variables)
  - boto3 installed: pip install boto3
  - The DynamoDB tables referenced in lambda_function.py must exist in your account/region

Tip: To point at a local DynamoDB (e.g. docker container), set:
  export AWS_ENDPOINT_URL=http://localhost:8000
  export AWS_DEFAULT_REGION=eu-north-1
"""

import sys
import json
from lambda_function import lambda_handler


def build_event(method, path, body=None, query_params=None, headers=None):
    """Build a mock API Gateway proxy event."""
    event = {
        "httpMethod": method.upper(),
        "path": path,
        "body": json.dumps(body) if body else None,
        "queryStringParameters": query_params or {},
        "headers": headers or {},
        "requestContext": {},
    }
    return event


def pretty_print(response):
    """Pretty-print the Lambda response."""
    status = response.get("statusCode", "?")
    body_raw = response.get("body", "{}")
    try:
        body = json.loads(body_raw)
    except (json.JSONDecodeError, TypeError):
        body = body_raw

    print(f"\n--- Response [{status}] ---")
    print(json.dumps(body, indent=2, default=str))
    print("---\n")


# ---------- Preset sample events ----------

SAMPLE_EVENTS = {
    "1": {
        "desc": "GET /zones — list all parking zones",
        "method": "GET",
        "path": "/zones",
    },
    "2": {
        "desc": "GET /bookings — get bookings for a user",
        "method": "GET",
        "path": "/bookings",
        "query": {"user_id": "testuser@example.com"},
    },
    "3": {
        "desc": "POST /bookings — create a booking",
        "method": "POST",
        "path": "/bookings",
        "body": {
            "zone_id": "zone1",
            "user_id": "testuser@example.com",
            "date": "2025-07-01",
            "start_time": "10:00",
            "end_time": "12:00",
            "amount": 60,
        },
    },
    "4": {
        "desc": "DELETE /bookings/<id> — cancel a booking",
        "method": "DELETE",
        "path": "/bookings/BK-EXAMPLE-001",
        "body": {"booking_id": "BK-EXAMPLE-001"},
    },
    "5": {
        "desc": "POST /bookings (scan_entry)",
        "method": "POST",
        "path": "/bookings",
        "body": {"action": "scan_entry", "booking_id": "BK-EXAMPLE-001"},
    },
    "6": {
        "desc": "POST /bookings (scan_exit)",
        "method": "POST",
        "path": "/bookings",
        "body": {"action": "scan_exit", "booking_id": "BK-EXAMPLE-001"},
    },
    "7": {
        "desc": "GET /pricing — get pricing rules",
        "method": "GET",
        "path": "/pricing",
        "query": {"zone_id": "zone1"},
    },
    "8": {
        "desc": "GET /analytics/trends",
        "method": "GET",
        "path": "/analytics/trends",
        "query": {"days": "7"},
    },
    "9": {
        "desc": "GET /analytics/revenue",
        "method": "GET",
        "path": "/analytics/revenue",
    },
    "10": {
        "desc": "POST /security — create security alert",
        "method": "POST",
        "path": "/security",
        "body": {
            "zone_id": "zone1",
            "alert_type": "unauthorized_access",
            "description": "Unknown vehicle detected",
        },
    },
    "11": {
        "desc": "POST /waitlist — join waitlist",
        "method": "POST",
        "path": "/waitlist",
        "body": {"zone_id": "zone1", "user_id": "testuser@example.com"},
    },
    "12": {
        "desc": "GET /users — get user profile",
        "method": "GET",
        "path": "/users",
        "query": {"user_id": "testuser@example.com"},
    },
    "0": {
        "desc": "Custom — enter your own method/path/body",
    },
}


def interactive_menu():
    """Show the interactive menu and invoke the handler."""
    print("\n=== Lambda Local Runner ===")
    print("Select an event to invoke:\n")
    for key in sorted(SAMPLE_EVENTS, key=lambda k: int(k)):
        print(f"  [{key}] {SAMPLE_EVENTS[key]['desc']}")

    choice = input("\nChoice: ").strip()
    if choice not in SAMPLE_EVENTS:
        print("Invalid choice.")
        return

    sample = SAMPLE_EVENTS[choice]

    if choice == "0":
        method = input("HTTP Method (GET/POST/PUT/DELETE): ").strip().upper() or "GET"
        path = input("Path (e.g. /zones): ").strip() or "/zones"
        body_str = input("Body JSON (or empty): ").strip()
        query_str = input("Query params JSON (or empty): ").strip()
        body = json.loads(body_str) if body_str else None
        query = json.loads(query_str) if query_str else None
    else:
        method = sample["method"]
        path = sample["path"]
        body = sample.get("body")
        query = sample.get("query")

    print(f"\nInvoking: {method} {path}")
    if body:
        print(f"Body: {json.dumps(body, indent=2)}")
    if query:
        print(f"Query: {query}")

    event = build_event(method, path, body=body, query_params=query)
    context = {}  # Lambda context mock (unused in this handler)
    response = lambda_handler(event, context)
    pretty_print(response)


def cli_invoke():
    """Handle CLI arguments: METHOD PATH [BODY_JSON]"""
    method = sys.argv[1].upper()
    path = sys.argv[2]
    body = json.loads(sys.argv[3]) if len(sys.argv) > 3 else None
    query = json.loads(sys.argv[4]) if len(sys.argv) > 4 else None

    print(f"Invoking: {method} {path}")
    event = build_event(method, path, body=body, query_params=query)
    response = lambda_handler(event, {})
    pretty_print(response)


if __name__ == "__main__":
    if len(sys.argv) >= 3:
        cli_invoke()
    else:
        interactive_menu()
