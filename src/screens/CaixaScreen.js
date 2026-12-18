import React, { useEffect, useState, useCallback } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import {
    View, Text, TextInput, TouchableOpacity, StyleSheet,
    Alert, ScrollView, ActivityIndicator, RefreshControl,
} from 'react-native';
import { supabase } from '../services/supabase';
import { KeyboardAwareScrollView } from 'react-native-keyboard-aware-scroll-view';

export default function CaixaScreen({ navigation }) {
    const [barbearia, setBarbearia] = useState(null);
    const [barbeiros, setBarbeiros] = useState([]);
    const [servicos, setServicos] = useState([]);
    const [lancamentos, setLancamentos] = useState([]);
    const [carregando, setCarregando] = useState(true);
    const [descricao, setDescricao] = useState('');
    const [valor, setValor] = useState('');
    const [tipo, setTipo] = useState('entrada');
    const [forma, setForma] = useState('pix');
    const [barbeiroId, setBarbeiroId] = useState(null);
    const [alertasValidade, setAlertasValidade] = useState([]);

    const carregar = useCallback(async () => {
        setCarregando(true);
        const { data: barbearias } = await supabase
            .from('barbearias').select('*').limit(1);
        const b = barbearias?.[0];
        setBarbearia(b);
        if (b) {
            const inicioDia = new Date();
            inicioDia.setHours(0, 0, 0, 0);
            const [{ data: listaBarbeiros }, { data: listaServicos }, { data }, { data: listaProdutos }] = await Promise.all([
                supabase.from('barbeiros').select('*').eq('barbearia_id', b.id).eq('ativo', true),
                supabase.from('servicos').select('*').eq('barbearia_id', b.id).eq('ativo', true),
                supabase.from('lancamentos_caixa').select('*')
                    .eq('barbearia_id', b.id)
                    .gte('created_at', inicioDia.toISOString())
                    .order('created_at', { ascending: false }),
                supabase.from('produtos').select('*').eq('barbearia_id', b.id).eq('ativo', true),
            ]);
            setBarbeiros(listaBarbeiros || []);
            setServicos(listaServicos || []);
            setLancamentos(data || []);
            const hoje = new Date();
            hoje.setHours(0, 0, 0, 0);
            const vencendo = (listaProdutos || []).filter((p) => {
                if (!p.validade) return false;
                const vencimento = new Date(p.validade + 'T00:00:00');
                const dias = Math.ceil((vencimento - hoje) / 86400000);
                return dias <= 7;
            });
            setAlertasValidade(vencendo);
        }
        setCarregando(false);
    }, []);

    useFocusEffect(useCallback(() => { carregar(); }, [carregar]));

    const escolherServico = (s) => {
        setDescricao(s.nome);
        setValor(String(s.preco).replace('.', ','));
    };

    const lancar = async () => {
        const v = parseFloat(valor.replace(',', '.'));
        if (!barbearia || !v || v <= 0) {
            Alert.alert('Atenção', 'Informe um valor válido.');
            return;
        }
        if (tipo === 'entrada' && barbeiros.length > 0 && !barbeiroId) {
            Alert.alert('Atenção', 'Selecione o barbeiro que fez o atendimento — é isso que alimenta a comissão.');
            return;
        }
        const { error } = await supabase.from('lancamentos_caixa').insert({
            barbearia_id: barbearia.id,
            barbeiro_id: tipo === 'entrada' ? barbeiroId : null,
            tipo,
            categoria: tipo === 'entrada' ? 'servico' : 'despesa',
            descricao: descricao.trim() || (tipo === 'entrada' ? 'Atendimento' : 'Despesa'),
            valor: v,
            forma_pagamento: forma,
        });
        if (error) {
            Alert.alert('Erro', 'Não consegui lançar. Tenta de novo.');
            return;
        }
        setDescricao('');
        setValor('');
        carregar();
    };

    const entradas = lancamentos.filter(l => l.tipo === 'entrada')
        .reduce((s, l) => s + Number(l.valor), 0);
    const saidas = lancamentos.filter(l => l.tipo === 'saida')
        .reduce((s, l) => s + Number(l.valor), 0);
    const saldo = entradas - saidas;
    const fmt = (n) => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
    const nomeBarbeiro = (id) => barbeiros.find(b => b.id === id)?.nome;

    if (carregando) {
        return (
            <View style={[styles.container, styles.centro]}>
                <ActivityIndicator color="#D4AF37" size="large" />
            </View>
        );
    }

    return (
        <KeyboardAwareScrollView
            style={styles.container}
            contentContainerStyle={styles.scroll}
            refreshControl={<RefreshControl refreshing={false} onRefresh={carregar} tintColor="#D4AF37" />}
            enableOnAndroid
            extraScrollHeight={90}
            keyboardShouldPersistTaps="handled"
        >
            <Text style={styles.badge}>💈 {barbearia?.nome}</Text>
            <Text style={styles.title}>Caixa de hoje</Text>

            {alertasValidade.length > 0 && (
                <TouchableOpacity
                    onPress={() => navigation.navigate('Estoque')}
                    style={{ backgroundColor: '#4A1F1F', borderColor: '#F44336', borderWidth: 1, borderRadius: 10, padding: 14, marginBottom: 16 }}
                >
                    <Text style={{ color: '#FF8A80', fontWeight: 'bold', fontSize: 16 }}>
                        ⚠️ {alertasValidade.length} produto(s) vencendo ou vencidos
                    </Text>
                    <Text style={{ color: '#FFF', marginTop: 6 }}>
                        Toque para ver no estoque.
                    </Text>
                </TouchableOpacity>
            )}

            <View style={styles.resumo}>
                <View style={styles.resumoItem}>
                    <Text style={styles.resumoLabel}>Entradas</Text>
                    <Text style={[styles.resumoValor, { color: '#4CAF50' }]}>{fmt(entradas)}</Text>
                </View>
                <View style={styles.resumoItem}>
                    <Text style={styles.resumoLabel}>Saídas</Text>
                    <Text style={[styles.resumoValor, { color: '#F44336' }]}>{fmt(saidas)}</Text>
                </View>
                <View style={styles.resumoItem}>
                    <Text style={styles.resumoLabel}>Saldo</Text>
                    <Text style={[styles.resumoValor, { color: '#D4AF37' }]}>{fmt(saldo)}</Text>
                </View>
            </View>

            <TouchableOpacity style={styles.btnSecundario} onPress={() => navigation.navigate('Comissao')}>
                <Text style={styles.btnSecundarioTexto}>Ver comissões</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.btnSecundario} onPress={() => navigation.navigate('Agenda')}>
                <Text style={styles.btnSecundarioTexto}>Ver agenda de hoje</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.btnSecundario} onPress={() => navigation.navigate('Estoque')}>
                <Text style={styles.btnSecundarioTexto}>Ver estoque</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.btnSecundario} onPress={() => navigation.navigate('Planos')}>
                <Text style={styles.btnSecundarioTexto}>Planos mensais</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.btnSecundario} onPress={() => navigation.navigate('Gerenciar')}>
                <Text style={styles.btnSecundarioTexto}>Gerenciar barbeiros e serviços</Text>
            </TouchableOpacity>
            <TouchableOpacity
                style={styles.btnSecundario}
                onPress={() => navigation.navigate('Retirada')}
            >
                <Text style={styles.btnSecundarioTexto}>Retirada do dono</Text>
            </TouchableOpacity>

            <Text style={styles.label}>Novo lançamento</Text>
            <View style={styles.linha}>
                {['entrada', 'saida'].map(t => (
                    <TouchableOpacity
                        key={t}
                        style={[styles.chip, tipo === t && styles.chipAtivo]}
                        onPress={() => setTipo(t)}
                    >
                        <Text style={[styles.chipTexto, tipo === t && styles.chipTextoAtivo]}>
                            {t === 'entrada' ? 'Entrada' : 'Saída'}
                        </Text>
                    </TouchableOpacity>
                ))}
            </View>

            {tipo === 'entrada' && barbeiros.length > 0 && (
                <>
                    <Text style={styles.label}>Barbeiro</Text>
                    <View style={styles.linhaWrap}>
                        {barbeiros.map(b => (
                            <TouchableOpacity
                                key={b.id}
                                style={[styles.chipSolto, barbeiroId === b.id && styles.chipAtivo]}
                                onPress={() => setBarbeiroId(b.id)}
                            >
                                <Text style={[styles.chipTexto, barbeiroId === b.id && styles.chipTextoAtivo]}>{b.nome}</Text>
                            </TouchableOpacity>
                        ))}
                    </View>
                </>
            )}

            {tipo === 'entrada' && servicos.length > 0 && (
                <>
                    <Text style={styles.label}>Serviço</Text>
                    <View style={styles.linhaWrap}>
                        {servicos.map(s => (
                            <TouchableOpacity key={s.id} style={styles.chipSolto} onPress={() => escolherServico(s)}>
                                <Text style={styles.chipTexto}>{s.nome} • {fmt(Number(s.preco))}</Text>
                            </TouchableOpacity>
                        ))}
                    </View>
                </>
            )}

            <TextInput
                style={styles.input}
                placeholder="Descrição (ex.: Corte + barba)"
                placeholderTextColor="#666"
                value={descricao}
                onChangeText={setDescricao}
            />
            <TextInput
                style={styles.input}
                placeholder="Valor (ex.: 45,00)"
                placeholderTextColor="#666"
                keyboardType="decimal-pad"
                value={valor}
                onChangeText={setValor}
            />

            <View style={styles.linha}>
                {['pix', 'cartao', 'dinheiro'].map(f => (
                    <TouchableOpacity
                        key={f}
                        style={[styles.chip, forma === f && styles.chipAtivo]}
                        onPress={() => setForma(f)}
                    >
                        <Text style={[styles.chipTexto, forma === f && styles.chipTextoAtivo]}>
                            {f === 'pix' ? 'Pix' : f === 'cartao' ? 'Cartão' : 'Dinheiro'}
                        </Text>
                    </TouchableOpacity>
                ))}
            </View>

            <TouchableOpacity style={styles.btn} onPress={lancar} activeOpacity={0.8}>
                <Text style={styles.btnTexto}>Lançar no caixa</Text>
            </TouchableOpacity>

            <Text style={styles.label}>Lançamentos de hoje</Text>
            {lancamentos.length === 0 ? (
                <Text style={styles.vazio}>Nenhum lançamento hoje ainda.</Text>
            ) : lancamentos.map(l => (
                <View key={l.id} style={styles.item}>
                    <View>
                        <Text style={styles.itemDescricao}>{l.descricao}</Text>
                        <Text style={styles.itemDetalhe}>
                            {nomeBarbeiro(l.barbeiro_id) ? `${nomeBarbeiro(l.barbeiro_id)} • ` : ''}
                            {l.forma_pagamento} • {new Date(l.created_at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                        </Text>
                    </View>
                    <Text style={{ color: l.tipo === 'entrada' ? '#4CAF50' : '#F44336', fontWeight: 'bold' }}>
                        {l.tipo === 'entrada' ? '+' : '-'} {fmt(Number(l.valor))}
                    </Text>
                </View>
            ))}
            <TouchableOpacity
                style={{ borderWidth: 1, borderColor: '#F44336', padding: 16, borderRadius: 10, alignItems: 'center', marginTop: 24 }}
                onPress={async () => {
                    await supabase.auth.signOut();
                    navigation.replace('Client');
                }}
                activeOpacity={0.8}
            >
                <Text style={{ color: '#F44336', fontWeight: 'bold', fontSize: 15 }}>Sair</Text>
            </TouchableOpacity>
        </KeyboardAwareScrollView>

    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#0F0F10' },
    centro: { alignItems: 'center', justifyContent: 'center' },
    scroll: { padding: 24, paddingTop: 40, paddingBottom: 60 },
    badge: {
        backgroundColor: '#2A2000', color: '#D4AF37', alignSelf: 'flex-start',
        paddingHorizontal: 10, paddingVertical: 4, borderRadius: 6,
        fontWeight: 'bold', fontSize: 12, marginBottom: 8,
    },
    title: { fontSize: 26, fontWeight: 'bold', color: '#FFF', marginBottom: 16 },
    resumo: { flexDirection: 'row', gap: 10, marginBottom: 20 },
    resumoItem: {
        flex: 1, backgroundColor: '#1C1C1E', borderRadius: 10, padding: 12,
        borderWidth: 1, borderColor: '#333', alignItems: 'center',
    },
    resumoLabel: { color: '#888', fontSize: 12, marginBottom: 4 },
    resumoValor: { fontSize: 16, fontWeight: 'bold' },
    btnSecundario: {
        borderWidth: 1, borderColor: '#D4AF37', paddingVertical: 10,
        borderRadius: 10, alignItems: 'center', marginBottom: 8,
    },
    btnSecundarioTexto: { color: '#D4AF37', fontWeight: 'bold' },
    label: { color: '#BBB', fontSize: 13, fontWeight: '600', marginBottom: 8, marginTop: 16 },
    linha: { flexDirection: 'row', gap: 8, marginBottom: 10 },
    linhaWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 10 },
    chip: {
        flex: 1, paddingVertical: 10, alignItems: 'center', borderRadius: 8,
        backgroundColor: '#1C1C1E', borderWidth: 1, borderColor: '#333',
    },
    chipSolto: {
        paddingVertical: 10, paddingHorizontal: 14, alignItems: 'center', borderRadius: 8,
        backgroundColor: '#1C1C1E', borderWidth: 1, borderColor: '#333',
    },
    chipAtivo: { backgroundColor: '#D4AF37', borderColor: '#D4AF37' },
    chipTexto: { color: '#AAA', fontWeight: '600' },
    chipTextoAtivo: { color: '#000', fontWeight: 'bold' },
    input: {
        backgroundColor: '#1C1C1E', color: '#FFF', padding: 14, borderRadius: 10,
        borderWidth: 1, borderColor: '#333', fontSize: 16, marginBottom: 10,
    },
    btn: {
        backgroundColor: '#D4AF37', padding: 16, borderRadius: 10,
        alignItems: 'center', marginTop: 6,
    },
    btnTexto: { color: '#000', fontWeight: 'bold', fontSize: 16 },
    vazio: { color: '#777', textAlign: 'center', marginTop: 12 },
    item: {
        flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
        backgroundColor: '#161618', borderRadius: 10, padding: 14, marginBottom: 8,
        borderWidth: 1, borderColor: '#2A2A2A',
    },
    itemDescricao: { color: '#FFF', fontWeight: '600' },
    itemDetalhe: { color: '#777', fontSize: 12, marginTop: 2 },
});