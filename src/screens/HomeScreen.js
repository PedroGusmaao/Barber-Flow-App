import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';

export default function HomeScreen({ navigation }) {
  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.badge}>Agilidade Total</Text>
        <Text style={styles.logo}>Barber<Text style={styles.highlight}>Flow</Text></Text>
        <Text style={styles.subtitle}>Agendamentos sem espera, gestão sem complicação.</Text>
      </View>

      <View style={styles.actions}>
        <TouchableOpacity 
          style={styles.cardBtn} 
          onPress={() => navigation.navigate('Client')}
          activeOpacity={0.8}
        >
          <Text style={styles.btnTitle}>💈 Quero Agendar Horário</Text>
          <Text style={styles.btnDescription}>Escolha serviços, barbeiro e reserve em segundos.</Text>
        </TouchableOpacity>

        <TouchableOpacity 
          style={[styles.cardBtn, styles.cardBtnOwner]} 
          onPress={() => navigation.navigate('Owner')}
          activeOpacity={0.8}
        >
          <Text style={styles.btnTitle}>💼 Sou Dono de Barbearia</Text>
          <Text style={styles.btnDescription}>Cadastre sua barbearia e gerencie sua agenda.</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0F0F10',
    paddingHorizontal: 24,
    justifyContent: 'center',
  },
  header: {
    marginBottom: 40,
  },
  badge: {
    backgroundColor: '#2A2000',
    color: '#D4AF37',
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
    fontWeight: 'bold',
    fontSize: 12,
    marginBottom: 10,
  },
  logo: {
    fontSize: 34,
    fontWeight: 'bold',
    color: '#FFF',
  },
  highlight: {
    color: '#D4AF37',
  },
  subtitle: {
    color: '#888',
    fontSize: 15,
    marginTop: 8,
    lineHeight: 22,
  },
  actions: {
    gap: 16, // Espaçamento entre os botões
  },
  cardBtn: {
    backgroundColor: '#1C1C1E',
    borderColor: '#333',
    borderWidth: 1,
    borderRadius: 14,
    padding: 20,
  },
  cardBtnOwner: {
    borderColor: '#D4AF37',
  },
  btnTitle: {
    color: '#FFF',
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 6,
  },
  btnDescription: {
    color: '#777',
    fontSize: 13,
  },
});