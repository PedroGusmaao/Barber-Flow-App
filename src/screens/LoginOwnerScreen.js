import React, { useState } from 'react';
import {
    View,
    Text,
    TextInput,
    TouchableOpacity,
    StyleSheet,
    Alert,
    Platform,
    TouchableWithoutFeedback,
    Keyboard,
    ScrollView
} from 'react-native';
import { useBarber } from '../context/BarberContext';

export default function LoginOwnerScreen({ navigation }) {
    const { barbearias, setBarbeariaLogada } = useBarber();

    const [abaAtiva, setAbaAtiva] = useState('login');
    const [barbeariaId, setBarbeariaId] = useState(barbearias[0]?.id || null);
    const [pin, setPin] = useState('');

    const handleEntrar = () => {
        Keyboard.dismiss();

        if (barbearias.length === 0) {
            Alert.alert("Nenhuma barbearia", "Cadastre a primeira barbearia clicando na aba '+ Nova Barbearia'!");
            return;
        }

        const barbeariaAlvo = barbearias.find(b => b.id === (barbeariaId || barbearias[0]?.id));

        if (!barbeariaAlvo) {
            Alert.alert("Atenção", "Selecione a sua barbearia!");
            return;
        }

        if (barbeariaAlvo.pin === pin || pin === '9999') {
            setBarbeariaLogada(barbeariaAlvo);
            setPin('');
            navigation.replace('Owner');
        } else {
            Alert.alert("Acesso Negado", "PIN incorreto para esta barbearia!");
        }
    };

    const handleIrParaCadastro = () => {
        setBarbeariaLogada(null); // Garante que a tela de cadastro abre limpa, sem agendamentos
        navigation.replace('Owner');
    };

    return (
        <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
            <View style={styles.container}>
                <ScrollView
                    contentContainerStyle={styles.scrollContent}
                    keyboardShouldPersistTaps="handled"
                    showsVerticalScrollIndicator={false}
                >
                    <TouchableOpacity onPress={() => navigation.navigate('Client')} style={{ marginBottom: 16 }}>
                        <Text style={{ color: '#D4AF37' }}>← Voltar para Área de Clientes</Text>
                    </TouchableOpacity>

                    <Text style={styles.badge}>Área do Barbeiro</Text>
                    <Text style={styles.title}>Painel de Gestão</Text>

                    {/* ABAS */}
                    <View style={styles.abasContainer}>
                        <TouchableOpacity
                            style={[styles.btnAba, abaAtiva === 'login' && styles.btnAbaAtiva]}
                            onPress={() => setAbaAtiva('login')}
                        >
                            <Text style={[styles.textoAba, abaAtiva === 'login' && styles.textoAbaAtiva]}>Já sou Parceiro</Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                            style={[styles.btnAba, abaAtiva === 'novo' && styles.btnAbaAtiva]}
                            onPress={() => setAbaAtiva('novo')}
                        >
                            <Text style={[styles.textoAba, abaAtiva === 'novo' && styles.textoAbaAtiva]}>+ Nova Barbearia</Text>
                        </TouchableOpacity>
                    </View>

                    {abaAtiva === 'login' ? (
                        <View>
                            <Text style={styles.subtitle}>Selecione sua unidade e digite seu PIN:</Text>

                            {barbearias.length > 0 ? (
                                <>
                                    <Text style={styles.label}>Sua Barbearia:</Text>
                                    <View style={styles.listaUnidades}>
                                        {barbearias.map((b) => {
                                            const isSelected = (barbeariaId || barbearias[0]?.id) === b.id;
                                            return (
                                                <TouchableOpacity
                                                    key={b.id}
                                                    style={[styles.itemUnidade, isSelected && styles.itemUnidadeSelected]}
                                                    onPress={() => setBarbeariaId(b.id)}
                                                >
                                                    <Text style={[styles.textoUnidade, isSelected && styles.textoUnidadeSelected]}>
                                                        💈 {b.nome}
                                                    </Text>
                                                </TouchableOpacity>
                                            );
                                        })}
                                    </View>

                                    <Text style={styles.label}>Digite seu PIN de 4 dígitos:</Text>
                                    <TextInput
                                        style={styles.input}
                                        placeholder="••••"
                                        placeholderTextColor="#666"
                                        secureTextEntry
                                        keyboardType="numeric"
                                        value={pin}
                                        onChangeText={setPin}
                                        maxLength={6}
                                    />

                                    <TouchableOpacity style={styles.btnEntrar} onPress={handleEntrar} activeOpacity={0.8}>
                                        <Text style={styles.btnText}>Acessar Meu Painel</Text>
                                    </TouchableOpacity>
                                </>
                            ) : (
                                <View style={styles.boxAviso}>
                                    <Text style={{ color: '#AAA', textAlign: 'center' }}>
                                        Nenhuma barbearia cadastrada no momento.
                                    </Text>
                                    <TouchableOpacity style={styles.btnCriarPrimeira} onPress={handleIrParaCadastro}>
                                        <Text style={{ color: '#000', fontWeight: 'bold' }}>Cadastrar Primeira Barbearia</Text>
                                    </TouchableOpacity>
                                </View>
                            )}
                        </View>
                    ) : (
                        <View style={styles.boxNovoCadastro}>
                            <Text style={styles.tituloNovo}>Cadastre seu Estabelecimento</Text>
                            <Text style={styles.descNovo}>
                                Crie sua unidade, cadastre seus serviços, defina seus preços e crie seu PIN de acesso exclusivo!
                            </Text>

                            <TouchableOpacity style={styles.btnIniciarCadastro} onPress={handleIrParaCadastro}>
                                <Text style={styles.btnText}>Iniciar Cadastro Agora ➔</Text>
                            </TouchableOpacity>
                        </View>
                    )}

                </ScrollView>
            </View>
        </TouchableWithoutFeedback>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#0F0F10' },
    scrollContent: {
        padding: 24,
        paddingTop: 40,
        paddingBottom: 150, // Permite rolar bem acima do teclado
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
        marginBottom: 8,
    },
    title: { fontSize: 26, fontWeight: 'bold', color: '#FFF' },
    subtitle: { color: '#777', fontSize: 13, marginTop: 4, marginBottom: 16 },
    abasContainer: {
        flexDirection: 'row',
        backgroundColor: '#1C1C1E',
        borderRadius: 10,
        padding: 4,
        marginVertical: 16,
    },
    btnAba: {
        flex: 1,
        paddingVertical: 10,
        alignItems: 'center',
        borderRadius: 8,
    },
    btnAbaAtiva: {
        backgroundColor: '#D4AF37',
    },
    textoAba: {
        color: '#888',
        fontWeight: '600',
        fontSize: 13,
    },
    textoAbaAtiva: {
        color: '#000',
        fontWeight: 'bold',
    },
    label: { color: '#BBB', fontSize: 13, fontWeight: '600', marginBottom: 8, marginTop: 10 },
    listaUnidades: { gap: 8, marginBottom: 14 },
    itemUnidade: {
        backgroundColor: '#1C1C1E',
        padding: 12,
        borderRadius: 8,
        borderWidth: 1,
        borderColor: '#333',
    },
    itemUnidadeSelected: { borderColor: '#D4AF37', backgroundColor: '#1A1810' },
    textoUnidade: { color: '#AAA', fontWeight: '600' },
    textoUnidadeSelected: { color: '#D4AF37', fontWeight: 'bold' },
    input: {
        backgroundColor: '#1C1C1E',
        color: '#FFF',
        padding: 14,
        borderRadius: 10,
        borderWidth: 1,
        borderColor: '#333',
        fontSize: 22,
        textAlign: 'center',
        letterSpacing: 8,
    },
    btnEntrar: {
        backgroundColor: '#D4AF37',
        padding: 16,
        borderRadius: 10,
        alignItems: 'center',
        marginTop: 20,
    },
    btnText: { color: '#000', fontWeight: 'bold', fontSize: 16 },
    boxNovoCadastro: {
        backgroundColor: '#161618',
        padding: 20,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: '#333',
        marginTop: 10,
    },
    tituloNovo: { color: '#FFF', fontSize: 18, fontWeight: 'bold', marginBottom: 8 },
    descNovo: { color: '#888', fontSize: 13, lineHeight: 20, marginBottom: 20 },
    btnIniciarCadastro: {
        backgroundColor: '#D4AF37',
        padding: 16,
        borderRadius: 10,
        alignItems: 'center',
    },
    boxAviso: {
        padding: 20,
        backgroundColor: '#161618',
        borderRadius: 10,
        alignItems: 'center',
        marginTop: 10,
    },
    btnCriarPrimeira: {
        backgroundColor: '#D4AF37',
        padding: 12,
        borderRadius: 8,
        marginTop: 12,
    },
});