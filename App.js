import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { supabase } from './src/services/supabase';

import ClientScreen from './src/screens/ClientScreen';
import LoginOwnerScreen from './src/screens/LoginOwnerScreen';
import CaixaScreen from './src/screens/CaixaScreen';
import CadastroBarbeariaScreen from './src/screens/CadastroBarbeariaScreen';
import ComissaoScreen from './src/screens/ComissaoScreen';
import AgendaScreen from './src/screens/AgendaScreen';
import EstoqueScreen from './src/screens/EstoqueScreen';
import PlanosScreen from './src/screens/PlanosScreen';
import GerenciarScreen from './src/screens/GerenciarScreen';
import RetiradaScreen from './src/screens/RetiradaScreen';
import PainelBarbeiroScreen from './src/screens/PainelBarbeiroScreen';
import ProdutosBarbeiroScreen from './src/screens/ProdutosBarbeiroScreen';
import DashboardScreen from './src/screens/DashboardScreen';
import AvaliacaoScreen from './src/screens/AvaliacaoScreen';
import LoginClienteScreen from './src/screens/LoginClienteScreen';
import MarketplaceScreen from './src/screens/MarketplaceScreen';

const Stack = createNativeStackNavigator();

export default function App() {
  return (
    <NavigationContainer>
      <Stack.Navigator
        initialRouteName="Marketplace"
        screenOptions={{
          headerStyle: { backgroundColor: '#0F0F10' },
          headerTintColor: '#D4AF37',
          headerTitleStyle: { fontWeight: 'bold' },
        }}
      >
        <Stack.Screen
          name="Marketplace"
          component={MarketplaceScreen}
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="Client"
          component={ClientScreen}
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="LoginOwner"
          component={LoginOwnerScreen}
          options={{ title: 'Área do Dono' }}
        />
        <Stack.Screen
          name="Caixa"
          component={CaixaScreen}
          options={{ title: 'Caixa' }}
        />
        <Stack.Screen
          name="CadastroBarbearia"
          component={CadastroBarbeariaScreen}
          options={{ title: 'Cadastro' }}
        />
        <Stack.Screen
          name="Comissao"
          component={ComissaoScreen}
          options={{ title: 'Comissão' }}
        />
        <Stack.Screen
          name="Agenda"
          component={AgendaScreen}
          options={{ title: 'Agenda' }}
        />
        <Stack.Screen
          name="Estoque"
          component={EstoqueScreen}
          options={{ title: 'Estoque' }}
        />
        <Stack.Screen
          name="Planos"
          component={PlanosScreen}
          options={{ title: 'Planos Mensais' }}
        />
        <Stack.Screen
          name="Gerenciar"
          component={GerenciarScreen}
          options={{ title: 'Gerenciar' }}
        />
        <Stack.Screen
          name="Retirada"
          component={RetiradaScreen}
          options={{ title: 'Retirada do dono' }}
        />
        <Stack.Screen name="PainelBarbeiro"
          component={PainelBarbeiroScreen}
          options={{ title: 'Meu Painel' }}
        />
        <Stack.Screen name="ProdutosBarbeiro"
          component={ProdutosBarbeiroScreen}
          options={{ title: 'Produtos' }}
        />
        <Stack.Screen name="Dashboard"
          component={DashboardScreen}
          options={{ title: 'Dashboard' }}
        />
        <Stack.Screen name="Avaliacao"
          component={AvaliacaoScreen}
          options={{ title: 'Avaliar atendimento' }}
        />
        <Stack.Screen name="LoginCliente"
          component={LoginClienteScreen}
          options={{ title: 'Minha conta' }}
        />
      </Stack.Navigator>
    </NavigationContainer>
  );
}