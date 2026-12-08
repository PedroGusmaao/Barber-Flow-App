import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';

import { BarberProvider } from './src/context/BarberContext';

import ClientScreen from './src/screens/ClientScreen';
import LoginOwnerScreen from './src/screens/LoginOwnerScreen';
import OwnerScreen from './src/screens/OwnerScreen';

const Stack = createNativeStackNavigator();

export default function App() {
  return (
    <BarberProvider>
      <NavigationContainer>
        <Stack.Navigator
          initialRouteName="Client" // O APP JÁ ABRE DIRETO NO CLIENTE!
          screenOptions={{
            headerStyle: { backgroundColor: '#0F0F10' },
            headerTintColor: '#D4AF37',
            headerTitleStyle: { fontWeight: 'bold' },
          }}
        >
          <Stack.Screen
            name="Client"
            component={ClientScreen}
            options={{ headerShown: false }} // Sem barra nativa para ficar clean
          />
          <Stack.Screen
            name="LoginOwner"
            component={LoginOwnerScreen}
            options={{ title: 'Área do Dono' }}
          />
          <Stack.Screen
            name="Owner"
            component={OwnerScreen}
            options={{ title: 'Painel da Barbearia' }}
          />
        </Stack.Navigator>
      </NavigationContainer>
    </BarberProvider>
  );
}