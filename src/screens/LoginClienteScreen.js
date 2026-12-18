import React, { useState } from 'react';
import {
    View, Text, TextInput, TouchableOpacity, StyleSheet,
    Alert, ActivityIndicator,
} from 'react-native';
import { supabase } from '../services/supabase';
import { KeyboardAwareScrollView } from 'react-native-keyboard-aware-scroll-view';

export default function LoginClienteScreen({ navigation }) {
    const [modo, setModo] = useState('entrar');
    const [nome, setNome] = useState('');
    const [telefone, setTelefone] = useState('');
    const [email, setEmail] = useState('');
    const [senha, setSenha] = useState('');
    const [carregando, setCarregando] = useState(false);

    const salvarPerfil = async (userId) => {
        if (modo !== 'criar') return;
        await supabase.from('clientes').upsert({
            id: userId,
            nome: nome.trim(),
            telefone: telefone.trim(),
        });
    };

    const entrar = async () => {
        if (!email.trim() || !senha) {
            Alert.alert('Atenção', 'Informe e-mail e senha.');
            return;
        }
        if (modo === 'criar') {
            if (!nome.trim()) {
                Alert.alert('Atenção', 'Informe seu nome.');
                return;
            }
            if (telefone.replace(/\D/g, '').length < 10) {
                Alert.alert('Atenção', 'Informe seu telefone com DDD.');
                return;
            }
            if (senha.length < 6) {
                Alert.alert('Atenção', 'A senha precisa ter pelo menos 6 caracteres.');
                return;
            }
        }

        setCarregando(true);
        const resultado = modo === 'criar'
            ? await supabase.auth.signUp({
                email: email.trim().toLowerCase(),
                password: senha,
            })
            : await supabase.auth.signInWithPassword({
                email: email.trim().toLowerCase(),
                password: senha,
            });
        setCarregando(false);

        if (resultado.error) {
            Alert.alert(
                'Ops!',
                modo === 'criar'
                    ? 'Não consegui criar sua conta. Esse e-mail já pode estar cadastrado.'
                    : 'E-mail ou senha incorretos.'
            );
            return;
        }

        if (!resultado.data.session) {
            Alert.alert('Quase lá!', 'Confirme seu e-mail e depois entre com e-mail e senha.');
            setModo('entrar');
            return;
        }

        await salvarPerfil(resultado.data.user.id);
        navigation.replace('Marketplace');
    };

    return (
        <KeyboardAwareScrollView
            style={styles.container}
            contentContainerStyle={styles.scroll}
            enableOnAndroid
            extraScrollHeight={90}
            keyboardShouldPersistTaps="handled"
        >
            <Text style={styles.logo}>BARBERFLOW</Text>
            <Text style={styles.title}>
                {modo === 'criar' ? 'Criar minha conta' : 'Entrar'}
            </Text>
            <Text style={styles.subtitle}>
                {modo === 'criar'
                    ? 'Cadastre-se pra agendar e favoritar barbearias.'
                    : 'Entre pra agendar seu corte.'}
            </Text>

            {modo === 'criar' && (
                <>
                    <TextInput
                        style={styles.input}
                        placeholder="Seu nome"
                        placeholderTextColor="#666"
                        value={nome}
                        onChangeText={setNome}
                    />
                    <TextInput
                        style={styles.input}
                        placeholder="Seu telefone com DDD"
                        placeholderTextColor="#666"
                        keyboardType="phone-pad"
                        value={telefone}
                        onChangeText={setTelefone}
                    />
                </>
            )}

            <TextInput
                style={styles.input}
                placeholder="Seu e-mail"
                placeholderTextColor="#666"
                keyboardType="email-address"
                autoCapitalize="none"
                value={email}
                onChangeText={setEmail}
            />
            <TextInput
                style={styles.input}
                placeholder="Sua senha"
                placeholderTextColor="#666"
                secureTextEntry
                value={senha}
                onChangeText={setSenha}
            />

            <TouchableOpacity style={styles.btn} onPress={entrar} activeOpacity={0.8} disabled={carregando}>
                {carregando
                    ? <ActivityIndicator color="#000" />
                    : <Text style={styles.btnTexto}>
                        {modo === 'criar' ? 'Criar conta' : 'Entrar'}
                    </Text>}
            </TouchableOpacity>

            <TouchableOpacity
                style={styles.btnTrocar}
                onPress={() => setModo(modo === 'criar' ? 'entrar' : 'criar')}
            >
                <Text style={styles.btnTrocarTexto}>
                    {modo === 'criar'
                        ? 'Já tenho conta, quero entrar'
                        : 'Primeira vez? Criar minha conta'}
                </Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.btnVoltar} onPress={() => navigation.goBack()}>
                <Text style={styles.btnVoltarTexto}>Voltar</Text>
            </TouchableOpacity>
        </KeyboardAwareScrollView>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#0F0F10' },
    scroll: { padding: 24, paddingTop: 50, paddingBottom: 60 },
    logo: { color: '#D4AF37', fontWeight: 'bold', fontSize: 20, letterSpacing: 2 },
    title: { color: '#FFF', fontSize: 26, fontWeight: 'bold', marginTop: 16 },
    subtitle: { color: '#777', fontSize: 13, marginTop: 4, marginBottom: 20 },
    input: {
        backgroundColor: '#1C1C1E', color: '#FFF', padding: 14, borderRadius: 10,
        borderWidth: 1, borderColor: '#333', fontSize: 16, marginBottom: 10,
    },
    btn: {
        backgroundColor: '#D4AF37', padding: 16, borderRadius: 10,
        alignItems: 'center', marginTop: 6,
    },
    btnTexto: { color: '#000', fontWeight: 'bold', fontSize: 16 },
    btnTrocar: { alignItems: 'center', padding: 14 },
    btnTrocarTexto: { color: '#D4AF37', fontWeight: 'bold', fontSize: 15 },
    btnVoltar: { alignItems: 'center', padding: 8 },
    btnVoltarTexto: { color: '#777', fontWeight: 'bold', fontSize: 14 },
});