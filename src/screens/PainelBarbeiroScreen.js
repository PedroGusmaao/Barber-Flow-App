import React, { useState, useCallback } from 'react';
import {
    View, Text, TouchableOpacity, StyleSheet,
    Alert, ActivityIndicator, RefreshControl,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { supabase } from '../services/supabase';
import { KeyboardAwareScrollView } from 'react-native-keyboard-aware-scroll-view';

export default function PainelBarbeiroScreen({ navigation }) {
    const [barbeiro, setBarbeiro] = useState(null);
    const [barbearia, setBarbearia] = useState(null);
    const [agendamentos, setAgendamentos] = useState([]);
    const [lancamentos, setLancamentos] = useState([]);
    const [carregando, setCarregando] = useState(true);

    const carregar = useCallback(async () => {
        setCarregando(true);
        const { data: meuBarbeiro } = await supabase.rpc('vincular_barbeiro');
        setBarbeiro(meuBarbeiro);

        if (meuBarbeiro && meuBarbeiro.id) {
            const hoje = new Date();
            const inicioHoje = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate());
            const fimHoje = new Date(inicioHoje);
            fimHoje.setDate(fimHoje.getDate() + 1);

            const [{ data: loja }, { data: agenda }, { data: caixa }] = await Promise.all([
                supabase.from('barbearias').select('*').eq('id', meuBarbeiro.barbearia_id).single(),
                supabase.from('agendamentos')
                    .select('*, servicos(nome, preco)')
                    .eq('barbeiro_id', meuBarbeiro.id)
                    .gte('data_hora', inicioHoje.toISOString())
                    .lt('data_hora', fimHoje.toISOString())
                    .order('data_hora'),
                supabase.from('lancamentos_caixa')
                    .select('*')
                    .eq('barbeiro_id', meuBarbeiro.id)
                    .order('created_at', { ascending: false }),
            ]);
            setBarbearia(loja);
            setAgendamentos(agenda || []);
            setLancamentos(caixa || []);
        }
        setCarregando(false);
    }, []);

    useFocusEffect(useCallback(() => { carregar(); }, [carregar]));

    const concluir = async (agendamento) => {
        const { error } = await supabase.from('agendamentos')
            .update({ status: 'concluido' })
            .eq('id', agendamento.id);
        if (error) {
            Alert.alert('Erro', 'Não consegui concluir o atendimento.');
            return;
        }

        const { error: erroCaixa } = await supabase.from('lancamentos_caixa').insert({
            barbearia_id: barbeiro.barbearia_id,
            barbeiro_id: barbeiro.id,
            agendamento_id: agendamento.id,
            tipo: 'entrada',
            categoria: 'servico',
            descricao: agendamento.servicos?.nome || 'Serviço',
            valor: agendamento.servicos?.preco || 0,
            forma_pagamento: 'pix',
        });
        if (erroCaixa) {
            Alert.alert('Atenção', 'Atendimento concluído, mas o valor não entrou no caixa. Avise o dono.');
            carregar();
            return;
        }

        carregar();
        Alert.alert(
            'Atendimento concluído! 💈',
            'Antes do cliente ir embora, que tal oferecer algum produto da loja!!!',
            [
                { text: 'Agora não', style: 'cancel' },
                { text: 'Ver estoque', onPress: () => navigation.navigate('ProdutosBarbeiro') },
            ]
        );
    };

    const cancelar = async (agendamento) => {
        await supabase.from('agendamentos')
            .update({ status: 'cancelado' })
            .eq('id', agendamento.id);
        carregar();
    };

    const sair = async () => {
        await supabase.auth.signOut();
        navigation.replace('Client');
    };

    const fmt = (n) => Number(n || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

    const comissaoNoPeriodo = (inicio) => {
        if (!barbeiro) return 0;
        const total = lancamentos
            .filter(l => l.tipo === 'entrada' && l.categoria === 'servico' && new Date(l.created_at) >= inicio)
            .reduce((soma, l) => soma + Number(l.valor), 0);
        return total * (Number(barbeiro.percentual_comissao) / 100);
    };

    const hoje = new Date();
    const inicioHoje = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate());
    const inicioSemana = new Date(inicioHoje);
    inicioSemana.setDate(inicioSemana.getDate() - ((inicioSemana.getDay() + 6) % 7));
    const inicioMes = new Date(hoje.getFullYear(), hoje.getMonth(), 1);

    const comissaoGeradaTotal = comissaoNoPeriodo(new Date(0));
    const comissaoPagaTotal = lancamentos
        .filter(l => l.tipo === 'saida' && l.categoria === 'comissao')
        .reduce((soma, l) => soma + Number(l.valor), 0);
    const comissaoPendente = Math.max(comissaoGeradaTotal - comissaoPagaTotal, 0);

    const concluidosHoje = agendamentos.filter(a => a.status === 'concluido').length;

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
            <Text style={styles.title}>Olá, {barbeiro?.nome}</Text>
            <Text style={styles.subtitle}>Sua agenda e sua comissão, só suas.</Text>

            <View style={styles.cards}>
                <View style={styles.card}>
                    <Text style={styles.cardValor}>{concluidosHoje}</Text>
                    <Text style={styles.cardLabel}>Atendimentos hoje</Text>
                </View>
                <View style={styles.card}>
                    <Text style={styles.cardValor}>{fmt(comissaoPendente)}</Text>
                    <Text style={styles.cardLabel}>Comissão a receber</Text>
                </View>
            </View>

            <View style={styles.resumo}>
                <Text style={styles.resumoTitulo}>Minha comissão ({barbeiro?.percentual_comissao}%)</Text>
                <Text style={styles.resumoLinha}>Hoje: {fmt(comissaoNoPeriodo(inicioHoje))}</Text>
                <Text style={styles.resumoLinha}>Semana: {fmt(comissaoNoPeriodo(inicioSemana))}</Text>
                <Text style={styles.resumoLinha}>Mês: {fmt(comissaoNoPeriodo(inicioMes))}</Text>
            </View>

            <Text style={styles.label}>📅 Minha agenda de hoje</Text>
            {agendamentos.length === 0 ? (
                <Text style={styles.itemDetalhe}>Nenhum agendamento hoje ainda.</Text>
            ) : agendamentos.map(a => (
                <View key={a.id} style={styles.item}>
                    <View style={{ flex: 1 }}>
                        <Text style={styles.itemNome}>
                            {new Date(a.data_hora).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })} • {a.cliente_nome}
                        </Text>
                        <Text style={styles.itemDetalhe}>
                            {a.servicos?.nome} • {fmt(a.servicos?.preco)} • {a.status}
                            {a.cliente_telefone ? `\n${a.cliente_telefone}` : ''}
                        </Text>
                    </View>
                    {a.status === 'agendado' && (
                        <View>
                            <TouchableOpacity style={styles.btnConcluir} onPress={() => concluir(a)}>
                                <Text style={styles.btnConcluirTexto}>Concluir</Text>
                            </TouchableOpacity>
                            <TouchableOpacity style={styles.btnCancelar} onPress={() => cancelar(a)}>
                                <Text style={styles.btnCancelarTexto}>Cancelar</Text>
                            </TouchableOpacity>
                        </View>
                    )}
                </View>
            ))}

            <TouchableOpacity style={styles.btnSair} onPress={sair} activeOpacity={0.8}>
                <Text style={styles.btnSairTexto}>Sair</Text>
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
    title: { fontSize: 26, fontWeight: 'bold', color: '#FFF' },
    subtitle: { color: '#777', fontSize: 13, marginTop: 4, marginBottom: 16 },
    cards: { flexDirection: 'row', gap: 10, marginBottom: 12 },
    card: {
        flex: 1, backgroundColor: '#161618', borderRadius: 10, padding: 16,
        borderWidth: 1, borderColor: '#2A2A2A', alignItems: 'center',
    },
    cardValor: { color: '#D4AF37', fontSize: 20, fontWeight: 'bold' },
    cardLabel: { color: '#777', fontSize: 12, marginTop: 4, textAlign: 'center' },
    resumo: {
        backgroundColor: '#161618', borderRadius: 10, padding: 16,
        borderWidth: 1, borderColor: '#2A2A2A', marginBottom: 8,
    },
    resumoTitulo: { color: '#FFF', fontWeight: 'bold', fontSize: 15, marginBottom: 8 },
    resumoLinha: { color: '#BBB', fontSize: 14, marginTop: 2 },
    label: { color: '#BBB', fontSize: 13, fontWeight: '600', marginBottom: 8, marginTop: 18 },
    item: {
        flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
        backgroundColor: '#161618', borderRadius: 10, padding: 14, marginBottom: 8,
        borderWidth: 1, borderColor: '#2A2A2A',
    },
    itemNome: { color: '#FFF', fontWeight: 'bold', fontSize: 15 },
    itemDetalhe: { color: '#777', fontSize: 12, marginTop: 2 },
    btnConcluir: { backgroundColor: '#4CAF50', paddingVertical: 8, paddingHorizontal: 12, borderRadius: 8, marginBottom: 6 },
    btnConcluirTexto: { color: '#FFF', fontWeight: 'bold', fontSize: 13 },
    btnCancelar: { borderWidth: 1, borderColor: '#F44336', paddingVertical: 8, paddingHorizontal: 12, borderRadius: 8 },
    btnCancelarTexto: { color: '#F44336', fontWeight: 'bold', fontSize: 13 },
    btnSair: {
        borderWidth: 1, borderColor: '#F44336', padding: 16, borderRadius: 10,
        alignItems: 'center', marginTop: 24,
    },
    btnSairTexto: { color: '#F44336', fontWeight: 'bold', fontSize: 15 },
});