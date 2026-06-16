import React, {useState} from 'react';
import LoginScreen from './src/Loginscreen';
import HomeScreen from './src/Homescreen';
import ScheduleScreen from './src/Schedulescreen';

export type ScreenName = 'home' | 'schedule';

type AuthUser = {
  id: number;
  name: string;
  gatewayid: string;
  gatewayStatus: number;
};

export default function App() {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [gatewayId, setGatewayId] = useState('');
  const [screen, setScreen] = useState<ScreenName>('home');

  const handleLoginSuccess = (user: AuthUser) => {
    setGatewayId(user.gatewayid);
    setIsLoggedIn(true);
  };

  if (!isLoggedIn) {
    return (
      <LoginScreen
        onLoginSuccess={handleLoginSuccess}
      />
    );
  }

  switch (screen) {
    case 'schedule':
      return (
        <ScheduleScreen
          gatewayId={gatewayId}
          onNavigate={setScreen}
        />
      );

    default:
      return (
        <HomeScreen
          gatewayId={gatewayId}
          onNavigate={setScreen}
        />
      );
  }
}
