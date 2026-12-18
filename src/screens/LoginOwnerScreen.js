import React, { useState } from 'react';
import {
    View, Text, TextInput, TouchableOpacity, StyleSheet,
    Alert, Keyboard, TouchableWithoutFeedback, ActivityIndicator,
} from 'react-native';
import { supabase } from '../services/supabase';
import { KeyboardAwareScrollView } from 'react-native-keyboard-aware-scroll-view';

export default function LoginOwnerScreen({ navigation }) {
    const [email, setEmail] = useState('');
    const [senha, setSenha] = useState('');
    const [carregando, setCarregando] = useState(false);

    // Decide pra onde a pessoa vai depois de logar:
    // dono -> Dashboard | barbeiro vinculado -> PainelBarbeiro
    // cliente -> fica aqui e avisa | novo -> CadastroBarbearia
    const decidirDestino = async () => {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return;

        const { data: minhasBarbearias } = await supabase
            .from('barbearias').select('id').eq('dono_id', user.id).limit(1);

        if (minhasBarbearias && minhasBarbearias.length > 0) {
            navigation.replace('Dashboard');
            return;
        }

        const { data: barbeiro } = await supabase.rpc('vincular_barbeiro');
        if (barbeiro && barbeiro.id) {
            navigation.replace('PainelBarbeiro');
            return;
        }

        const { data: perfilCliente } = await supabase
            .from('clientes').select('id').eq('id', user.id).limit(1);

        if (perfilCliente && perfilCliente.length > 0) {
            Alert.alert(
                'Conta de cliente',
                'Você está logado com uma conta de cliente. Pra entrar como dono ou barbeiro, saia dessa conta e entre com o e-mail da barbearia.',
                [
                    { text: 'Continuar como cliente', onPress: () => navigation.replace('Marketplace') },
                    {
                        text: 'Sair e entrar como barbeiro',
                        onPress: async () => {
                            await supabase.auth.signOut();
                        },
                    },
                ]
            );
            return;
        }

        navigation.replace('CadastroBarbearia');
    };

    // Se já logou antes como dono/barbeiro, pula direto pro painel.
    // Se a sessão salva for de cliente, fica na tela de login.
    React.useEffect(() => {
        supabase.auth.getSession().then(async ({ data }) => {
            if (!data.session) return;
            const userId = data.session.user.id;

            const { data: minhasBarbearias } = await supabase
                .from('barbearias').select('id').eq('dono_id', userId).limit(1);
            if (minhasBarbearias && minhasBarbearias.length > 0) {
                navigation.replace('Dashboard');
                return;
            }

            const { data: barbeiro } = await supabase.rpc('vincular_barbeiro');
            if (barbeiro && barbeiro.id) {
                navigation.replace('PainelBarbeiro');
            }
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
        decidirDestino();
    };

    const handleCriarConta = async () => {
        Keyboard.dismiss();
        if (!email.trim() || !senha) {
            Alert.alert('Atenção', 'Preencha e-mail e senha para criar a conta.');
            return;
        }
        if (senha.length < 6) {
            Alert.alert('Atenção', 'A senha precisa ter pelo menos 6 caracteres.');
            return;
        }
        setCarregando(true);
        const { data, error } = await supabase.auth.signUp({
            email: email.trim().toLowerCase(),
            password: senha,
        });
        setCarregando(false);

        if (error) {
            Alert.alert('Erro', 'Não consegui criar a conta. Esse e-mail já pode estar cadastrado.');
            return;
        }
        if (!data.session) {
            Alert.alert('Conta criada!', 'Confirme seu e-mail e depois entre com e-mail e senha.');
            return;
        }
        decidirDestino();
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
                    <TouchableOpacity onPress={() => navigation.navigate('Marketplace')} style={{ marginBottom: 16 }}>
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

                    <TouchableOpacity style={styles.btnCriar} onPress={handleCriarConta} activeOpacity={0.8} disabled={carregando}>
                        <Text style={styles.btnCriarText}>Primeiro acesso? Criar minha conta</Text>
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
    btnCriar: {
        borderWidth: 1, borderColor: '#D4AF37', padding: 16, borderRadius: 10,
        alignItems: 'center', marginTop: 12,
    },
    btnCriarText: { color: '#D4AF37', fontWeight: 'bold', fontSize: 15 },
});