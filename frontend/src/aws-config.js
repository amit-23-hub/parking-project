const awsConfig = {
  Auth: {
    Cognito: {
      userPoolId: 'eu-north-1_LI7c23cPq',
      userPoolClientId: '4mbke261q3s5c1i0t470kaei2v',
      loginWith: {
        email: true,
      },
    },
  },
};

export default awsConfig;
