import React, { useState } from 'react';
import {
    View, Text, TextInput, TouchableOpacity, StyleSheet,
    Alert, ActivityIndicator,
} from 'react-native';
import { supabase } from '../services/supabase';
import { KeyboardAwareScrollView } from 'react-native-keyboard-aware-scroll-view';

export default function CadastroBarbeariaScreen({ navigation }) {
    const [nome, setNome] = useState('');
    const [endereco, setEndereco] = useState('');
    const [cidade, setCidade] = useState('');
    const [servicos, setServicos] = useState([{ nome: '', preco: '' }]);
    const [barbeiros, setBarbeiros] = useState([{ nome: '', comissao: '50', email: '' }]);
    const [salvando, setSalvando] = useState(false);

    const atualizar = (lista, setLista, i, campo, valor) => {
        const nova = [...lista];
        nova[i][campo] = valor;
        setLista(nova);
    };

    const salvar = async () => {
        if (!nome.trim()) {
            Alert.alert('Atenção', 'Informe o nome da barbearia.');
            return;
        }
        const servicosValidos = servicos.filter(s => s.nome.trim() && parseFloat(s.preco.replace(',', '.')) > 0);
        const barbeirosValidos = barbeiros.filter(b => b.nome.trim());
        if (servicosValidos.length === 0) {
            Alert.alert('Atenção', 'Cadastre pelo menos um serviço com preço.');
            return;
        }
        if (barbeirosValidos.length === 0) {
            Alert.alert('Atenção', 'Cadastre pelo menos um barbeiro.');
            return;
        }

        setSalvando(true);
        const { data: { user } } = await supabase.auth.getUser();

        const { data: barbearia, error } = await supabase
            .from('barbearias')
            .insert({
                nome: nome.trim(),
                dono_id: user.id,
                endereco: endereco.trim() || null,
                cidade: cidade.trim() || null,
            })
            .select()
            .single();

        if (error) {
            setSalvando(false);
            Alert.alert('Erro', 'Não consegui cadastrar a barbearia.');
            return;
        }

        await supabase.from('servicos').insert(
            servicosValidos.map(s => ({
                barbearia_id: barbearia.id,
                nome: s.nome.trim(),
                preco: parseFloat(s.preco.replace(',', '.')),
            }))
        );

        await supabase.from('barbeiros').insert(
            barbeirosValidos.map(b => ({
                barbearia_id: barbearia.id,
                nome: b.nome.trim(),
                percentual_comissao: parseFloat(b.comissao.replace(',', '.')) || 50,
                email: b.email.trim().toLowerCase() || null,
            }))
        );

        setSalvando(false);
        Alert.alert('Pronto! 💈', 'Barbearia cadastrada com sucesso.');
        navigation.replace('Dashboard');
    };

    return (
        <KeyboardAwareScrollView
            style={styles.container}
            contentContainerStyle={styles.scroll}
            enableOnAndroid
            extraScrollHeight={90}
            keyboardShouldPersistTaps="handled"
        >
            <Text style={styles.badge}>Primeiro acesso</Text>
            <Text style={styles.title}>Cadastre sua barbearia</Text>
            <Text style={styles.subtitle}>Nome, endereço, serviços e equipe — depois disso você cai direto no painel.</Text>

            <Text style={styles.label}>Nome da barbearia</Text>
            <TextInput
                style={styles.input}
                placeholder="Ex.: Barbearia do Pedro"
                placeholderTextColor="#666"
                value={nome}
                onChangeText={setNome}
            />

            <Text style={styles.label}>Endereço</Text>
            <TextInput
                style={styles.input}
                placeholder="Rua, número e bairro"
                placeholderTextColor="#666"
                value={endereco}
                onChangeText={setEndereco}
            />
            <TextInput
                style={styles.input}
                placeholder="Cidade - UF (ex.: Contagem - MG)"
                placeholderTextColor="#666"
                value={cidade}
                onChangeText={setCidade}
            />

            <Text style={styles.label}>Serviços e preços</Text>
            {servicos.map((s, i) => (
                <View key={i} style={styles.linha}>
                    <TextInput
                        style={[styles.input, { flex: 2 }]}
                        placeholder="Serviço (ex.: Corte)"
                        placeholderTextColor="#666"
                        value={s.nome}
                        onChangeText={v => atualizar(servicos, setServicos, i, 'nome', v)}
                    />
                    <TextInput
                        style={[styles.input, { flex: 1 }]}
                        placeholder="45,00"
                        placeholderTextColor="#666"
                        keyboardType="decimal-pad"
                        value={s.preco}
                        onChangeText={v => atualizar(servicos, setServicos, i, 'preco', v)}
                    />
                </View>
            ))}
            <TouchableOpacity onPress={() => setServicos([...servicos, { nome: '', preco: '' }])}>
                <Text style={styles.adicionar}>+ Adicionar serviço</Text>
            </TouchableOpacity>

            <Text style={styles.label}>Barbeiros e comissão (%)</Text>
            {barbeiros.map((b, i) => (
                <View key={i}>
                    <View style={styles.linha}>
                        <TextInput
                            style={[styles.input, { flex: 2 }]}
                            placeholder="Nome do barbeiro"
                            placeholderTextColor="#666"
                            value={b.nome}
                            onChangeText={v => atualizar(barbeiros, setBarbeiros, i, 'nome', v)}
                        />
                        <TextInput
                            style={[styles.input, { flex: 1 }]}
                            placeholder="50"
                            placeholderTextColor="#666"
                            keyboardType="decimal-pad"
                            value={b.comissao}
                            onChangeText={v => atualizar(barbeiros, setBarbeiros, i, 'comissao', v)}
                        />
                    </View>
                    <TextInput
                        style={styles.input}
                        placeholder="E-mail do barbeiro (login dele no app)"
                        placeholderTextColor="#666"
                        keyboardType="email-address"
                        autoCapitalize="none"
                        value={b.email}
                        onChangeText={v => atualizar(barbeiros, setBarbeiros, i, 'email', v)}
                    />
                </View>
            ))}
            <TouchableOpacity onPress={() => setBarbeiros([...barbeiros, { nome: '', comissao: '50', email: '' }])}>
                <Text style={styles.adicionar}>+ Adicionar barbeiro</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.btn} onPress={salvar} activeOpacity={0.8} disabled={salvando}>
                {salvando
                    ? <ActivityIndicator color="#000" />
                    : <Text style={styles.btnTexto}>Cadastrar e entrar no painel</Text>}
            </TouchableOpacity>
        </KeyboardAwareScrollView>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#0F0F10' },
    scroll: { padding: 24, paddingTop: 40, paddingBottom: 60 },
    badge: {
        backgroundColor: '#2A2000', color: '#D4AF37', alignSelf: 'flex-start',
        paddingHorizontal: 10, paddingVertical: 4, borderRadius: 6,
        fontWeight: 'bold', fontSize: 12, marginBottom: 8,
    },
    title: { fontSize: 26, fontWeight: 'bold', color: '#FFF' },
    subtitle: { color: '#777', fontSize: 13, marginTop: 4, marginBottom: 8 },
    label: { color: '#BBB', fontSize: 13, fontWeight: '600', marginBottom: 8, marginTop: 18 },
    linha: { flexDirection: 'row', gap: 8 },
    input: {
        backgroundColor: '#1C1C1E', color: '#FFF', padding: 14, borderRadius: 10,
        borderWidth: 1, borderColor: '#333', fontSize: 16, marginBottom: 10,
    },
    adicionar: { color: '#D4AF37', fontWeight: '600', marginTop: 2 },
    btn: {
        backgroundColor: '#D4AF37', padding: 16, borderRadius: 10,
        alignItems: 'center', marginTop: 28,
    },
    btnTexto: { color: '#000', fontWeight: 'bold', fontSize: 16 },
});