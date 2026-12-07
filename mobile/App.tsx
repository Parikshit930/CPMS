import { ActivityIndicator, View } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { AuthProvider, useAuth } from './src/contexts/AuthContext';
import { UpdateModal } from './src/components/UpdateModal';
import LoginScreen from './src/screens/LoginScreen';
import DashboardScreen from './src/screens/DashboardScreen';
import TodoLeaderboardScreen from './src/screens/TodoLeaderboardScreen';
import MovementScreen from './src/screens/MovementScreen';
import ComplaintsScreen from './src/screens/ComplaintsScreen';
import ProfileScreen from './src/screens/ProfileScreen';
import { THEME } from './src/theme';

const Tab = createBottomTabNavigator();

function RootNavigator() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <View style={{ flex: 1, backgroundColor: THEME.bg, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" color={THEME.emerald} />
      </View>
    );
  }

  if (!user) {
    return <LoginScreen />;
  }

  const isStudent = user.role === 'student';

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarStyle: {
          backgroundColor: '#180E13',
          borderTopColor: 'rgba(255,255,255,0.12)',
          height: 62,
          paddingBottom: 8,
          paddingTop: 6,
        },
        tabBarActiveTintColor: THEME.emerald,
        tabBarInactiveTintColor: THEME.textMuted,
        tabBarIcon: ({ color, size }) => {
          let iconName: keyof typeof Ionicons.glyphMap = 'grid-outline';
          if (route.name === 'Dashboard') iconName = 'grid-outline';
          else if (route.name === 'To-Do') iconName = 'checkbox-outline';
          else if (route.name === 'Movement') iconName = 'swap-horizontal-outline';
          else if (route.name === 'Complaints') iconName = 'document-text-outline';
          else if (route.name === 'Profile') iconName = 'person-outline';
          return <Ionicons name={iconName} size={size} color={color} />;
        },
      })}
    >
      <Tab.Screen name="Dashboard" component={DashboardScreen} />
      {isStudent && <Tab.Screen name="To-Do" component={TodoLeaderboardScreen} />}
      <Tab.Screen name="Movement" component={MovementScreen} />
      <Tab.Screen name="Complaints" component={ComplaintsScreen} />
      <Tab.Screen name="Profile" component={ProfileScreen} />
    </Tab.Navigator>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <NavigationContainer>
          <StatusBar style="light" />
          <RootNavigator />
          <UpdateModal />
        </NavigationContainer>
      </AuthProvider>
    </SafeAreaProvider>
  );
}
