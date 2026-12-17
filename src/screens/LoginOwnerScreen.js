import React, { useState } from 'react';
import {
    View, Text, TextInput, TouchableOpacity, StyleSheet,
    Alert, Keyboard, TouchableWithoutFeedback, ScrollView, ActivityIndicator,
} from 'react-native';
import { supabase } from '../services/supabase';
import { KeyboardAwareScrollView } from 'react-native-keyboard-aware-scroll-view';

export default function LoginOwnerScreen({ navigation }) {
    const [email, setEmail] = useState('');
    const [senha, setSenha] = useState('');
    const [carregando, setCarregando] = useState(false);

    // Se o dono já logou antes, pula direto pro painel sem pedir senha
    React.useEffect(() => {
        supabase.auth.getSession().then(async ({ data }) => {
            if (!data.session) return;
            const { data: barbearias } = await supabase
                .from('barbearias').select('id').limit(1);
            navigation.replace(
                barbearias && barbearias.length > 0 ? 'Caixa' : 'CadastroBarbearia'
            );
        });
    }, []);

    const handleEntrar = async () => {
        Keyboard.dismiss();
        if (!email.trim() || !senha) {
            Alert.alert('Atenção', 'Preencha e-mail e senha.');
            return;
        }
        setCarregando(true);
        const { error } = await supabase.auth.signInWithPassword({
            email: email.trim().toLowerCase(),
            password: senha,
        });
        setCarregando(false);

        if (error) {
            Alert.alert('Acesso negado', 'E-mail ou senha incorretos.');
            return;
        }
        const { data: barbearias } = await supabase
            .from('barbearias').select('id').limit(1);

        if (barbearias && barbearias.length > 0) {
            navigation.replace('Caixa');
        } else {
            navigation.replace('CadastroBarbearia');
        }
    };

    return (
        <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
            <View style={styles.container}>
                <KeyboardAwareScrollView
                    contentContainerStyle={styles.scrollContent}
                    keyboardShouldPersistTaps="handled"
                    enableOnAndroid
                    extraScrollHeight={90}
                >
                    <TouchableOpacity onPress={() => navigation.navigate('Client')} style={{ marginBottom: 16 }}>
                        <Text style={{ color: '#D4AF37' }}>← Voltar para Área de Clientes</Text>
                    </TouchableOpacity>

                    <Text style={styles.badge}>Área do Barbeiro</Text>
                    <Text style={styles.title}>Painel de Gestão</Text>
                    <Text style={styles.subtitle}>Entre com seu e-mail e senha:</Text>

                    <Text style={styles.label}>E-mail:</Text>
                    <TextInput
                        style={styles.input}
                        placeholder="seu@email.com"
                        placeholderTextColor="#666"
                        keyboardType="email-address"
                        autoCapitalize="none"
                        value={email}
                        onChangeText={setEmail}
                    />

                    <Text style={styles.label}>Senha:</Text>
                    <TextInput
                        style={styles.input}
                        placeholder="••••••••"
                        placeholderTextColor="#666"
                        secureTextEntry
                        value={senha}
                        onChangeText={setSenha}
                    />

                    <TouchableOpacity style={styles.btnEntrar} onPress={handleEntrar} activeOpacity={0.8} disabled={carregando}>
                        {carregando
                            ? <ActivityIndicator color="#000" />
                            : <Text style={styles.btnText}>Acessar Meu Painel</Text>}
                    </TouchableOpacity>
                </KeyboardAwareScrollView>
            </View>
        </TouchableWithoutFeedback>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#0F0F10' },
    scrollContent: { padding: 24, paddingTop: 40, paddingBottom: 150 },
    badge: {
        backgroundColor: '#2A2000', color: '#D4AF37', alignSelf: 'flex-start',
        paddingHorizontal: 10, paddingVertical: 4, borderRadius: 6,
        fontWeight: 'bold', fontSize: 12, marginBottom: 8,
    },
    title: { fontSize: 26, fontWeight: 'bold', color: '#FFF' },
    subtitle: { color: '#777', fontSize: 13, marginTop: 4, marginBottom: 16 },
    label: { color: '#BBB', fontSize: 13, fontWeight: '600', marginBottom: 8, marginTop: 10 },
    input: {
        backgroundColor: '#1C1C1E', color: '#FFF', padding: 14, borderRadius: 10,
        borderWidth: 1, borderColor: '#333', fontSize: 16,
    },
    btnEntrar: {
        backgroundColor: '#D4AF37', padding: 16, borderRadius: 10,
        alignItems: 'center', marginTop: 24,
    },
    btnText: { color: '#000', fontWeight: 'bold', fontSize: 16 },
});