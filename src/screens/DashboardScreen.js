import React, { useState, useCallback } from 'react';
import {
    View, Text, TouchableOpacity, StyleSheet,
    Alert, ActivityIndicator, RefreshControl, ScrollView,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { supabase } from '../services/supabase';
import { KeyboardAwareScrollView } from 'react-native-keyboard-aware-scroll-view';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';

export default function DashboardScreen({ navigation }) {
    const [barbearia, setBarbearia] = useState(null);
    const [barbeiros, setBarbeiros] = useState([]);
    const [lancamentos, setLancamentos] = useState([]);
    const [agendamentosHoje, setAgendamentosHoje] = useState([]);
    const [planos, setPlanos] = useState([]);
    const [produtos, setProdutos] = useState([]);
    const [avaliacoes, setAvaliacoes] = useState([]);
    const [carregando, setCarregando] = useState(true);

    const carregar = useCallback(async () => {
        setCarregando(true);
        const { data: { user } } = await supabase.auth.getUser();
        const { data: lojas } = await supabase.from('barbearias')
            .select('*').eq('dono_id', user.id).limit(1);
        const loja = lojas?.[0];
        setBarbearia(loja);

        if (loja) {
            const hoje = new Date();
            const inicioHoje = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate());
            const fimHoje = new Date(inicioHoje);
            fimHoje.setDate(fimHoje.getDate() + 1);

            const [
                { data: listaBarbeiros },
                { data: listaLancamentos },
                { data: listaAgenda },
                { data: listaPlanos },
                { data: listaProdutos },
                { data: listaAvaliacoes },
            ] = await Promise.all([
                supabase.from('barbeiros').select('*').eq('barbearia_id', loja.id).order('nome'),
                supabase.from('lancamentos_caixa').select('*').eq('barbearia_id', loja.id)
                    .order('created_at', { ascending: false }),
                supabase.from('agendamentos').select('*').eq('barbearia_id', loja.id)
                    .gte('data_hora', inicioHoje.toISOString())
                    .lt('data_hora', fimHoje.toISOString()),
                supabase.from('planos').select('*').eq('barbearia_id', loja.id).eq('ativo', true),
                supabase.from('produtos').select('*').eq('barbearia_id', loja.id).eq('ativo', true),
                supabase.from('avaliacoes').select('*, barbeiros(nome)')
                    .eq('barbearia_id', loja.id)
                    .order('created_at', { ascending: false })
                    .limit(10),
            ]);
            setBarbeiros(listaBarbeiros || []);
            setLancamentos(listaLancamentos || []);
            setAgendamentosHoje(listaAgenda || []);
            setPlanos(listaPlanos || []);
            setProdutos(listaProdutos || []);
            setAvaliacoes(listaAvaliacoes || []);
        }
        setCarregando(false);
    }, []);

    useFocusEffect(useCallback(() => { carregar(); }, [carregar]));

    const fmt = (n) => Number(n || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

    const hoje = new Date();
    const inicioHoje = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate());
    const inicioSemana = new Date(inicioHoje);
    inicioSemana.setDate(inicioSemana.getDate() - ((inicioSemana.getDay() + 6) % 7));
    const inicioMes = new Date(hoje.getFullYear(), hoje.getMonth(), 1);

    const entradasNoPeriodo = (inicio) => lancamentos
        .filter(l => l.tipo === 'entrada' && new Date(l.created_at) >= inicio)
        .reduce((soma, l) => soma + Number(l.valor), 0);

    const saidasHoje = lancamentos
        .filter(l => l.tipo === 'saida' && new Date(l.created_at) >= inicioHoje)
        .reduce((soma, l) => soma + Number(l.valor), 0);

    const concluidosHoje = agendamentosHoje.filter(a => a.status === 'concluido').length;
    const agendadosHoje = agendamentosHoje.filter(a => a.status === 'agendado').length;
    const faturamentoHoje = entradasNoPeriodo(inicioHoje);
    const ticketMedio = concluidosHoje > 0 ? faturamentoHoje / concluidosHoje : 0;

    const comissaoPendenteBarbeiro = (barbeiro) => {
        const gerada = lancamentos
            .filter(l => l.barbeiro_id === barbeiro.id && l.tipo === 'entrada' && l.categoria === 'servico')
            .reduce((soma, l) => soma + Number(l.valor), 0) * (Number(barbeiro.percentual_comissao) / 100);
        const paga = lancamentos
            .filter(l => l.barbeiro_id === barbeiro.id && l.tipo === 'saida' && l.categoria === 'comissao')
            .reduce((soma, l) => soma + Number(l.valor), 0);
        return Math.max(gerada - paga, 0);
    };
    const comissaoPendenteTotal = barbeiros.reduce(
        (soma, b) => soma + comissaoPendenteBarbeiro(b), 0
    );

    const statusPlano = (plano) => {
        const agora = new Date();
        const ultimo = plano.ultimo_pagamento ? new Date(plano.ultimo_pagamento + 'T00:00:00') : null;
        const pagoEsteMes = ultimo
            && ultimo.getFullYear() === agora.getFullYear()
            && ultimo.getMonth() === agora.getMonth();
        if (pagoEsteMes) return 'em_dia';
        if (agora.getDate() > plano.dia_vencimento) return 'atrasado';
        if (plano.dia_vencimento - agora.getDate() <= 3) return 'vencendo';
        return 'em_dia';
    };
    const planosAtrasados = planos.filter(p => statusPlano(p) === 'atrasado').length;
    const planosVencendo = planos.filter(p => statusPlano(p) === 'vencendo').length;

    const diasParaVencer = (validade) => {
        if (!validade) return null;
        const alvo = new Date(validade + 'T00:00:00');
        return Math.ceil((alvo - inicioHoje) / (1000 * 60 * 60 * 24));
    };
    const produtosValidade = produtos.filter(p => {
        const dias = diasParaVencer(p.validade);
        return dias !== null && dias <= 7;
    });
    const produtosEstoqueBaixo = produtos.filter(
        p => p.quantidade_estoque <= (p.estoque_minimo ?? 2)
    );

    const sair = async () => {
        await supabase.auth.signOut();
        navigation.replace('Client');
    };

    const exportarAgenda = async () => {
        try {
            const hoje = new Date();
            const inicio = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate());
            const fim = new Date(inicio);
            fim.setDate(fim.getDate() + 30);

            const { data, error } = await supabase.from('agendamentos')
                .select('*, barbeiros(nome), servicos(nome)')
                .eq('barbearia_id', barbearia.id)
                .gte('data_hora', inicio.toISOString())
                .lt('data_hora', fim.toISOString())
                .order('data_hora');

            if (error) {
                Alert.alert('Erro', 'Não consegui buscar a agenda pra exportar.');
                return;
            }

            const linhas = ['Data;Hora;Cliente;Telefone;Barbeiro;Serviço;Status'];
            (data || []).forEach(a => {
                const quando = new Date(a.data_hora);
                linhas.push([
                    quando.toLocaleDateString('pt-BR'),
                    quando.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
                    a.cliente_nome || '',
                    a.cliente_telefone || '',
                    a.barbeiros?.nome || '',
                    a.servicos?.nome || '',
                    a.status || '',
                ].join(';'));
            });

            const nomeArquivo = `agenda-backup-${inicio.toISOString().slice(0, 10)}.csv`;
            const caminho = FileSystem.cacheDirectory + nomeArquivo;
            await FileSystem.writeAsStringAsync(caminho, '\uFEFF' + linhas.join('\n'), {
                encoding: FileSystem.EncodingType.UTF8,
            });

            if (await Sharing.isAvailableAsync()) {
                await Sharing.shareAsync(caminho, {
                    mimeType: 'text/csv',
                    dialogTitle: 'Backup da agenda',
                });
            } else {
                Alert.alert('Atenção', 'Compartilhamento não disponível neste aparelho.');
            }
        } catch (e) {
            Alert.alert('Erro', 'Não consegui gerar o backup da agenda.');
        }
    };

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
            <Text style={styles.title}>Dashboard</Text>
            <Text style={styles.subtitle}>A barbearia inteira num olhar só.</Text>

            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.menuBarra}>
                {[
                    { nome: 'Caixa', tela: 'Caixa' },
                    { nome: 'Agenda', tela: 'Agenda' },
                    { nome: 'Comissões', tela: 'Comissao' },
                    { nome: 'Estoque', tela: 'Estoque' },
                    { nome: 'Planos mensais', tela: 'Planos' },
                    { nome: 'Gerenciar', tela: 'Gerenciar' },
                    { nome: 'Retirada', tela: 'Retirada' },
                ].map(item => (
                    <TouchableOpacity
                        key={item.tela}
                        style={styles.menuItem}
                        onPress={() => navigation.navigate(item.tela)}
                        activeOpacity={0.8}
                    >
                        <Text style={styles.menuTexto}>{item.nome}</Text>
                    </TouchableOpacity>
                ))}
                <TouchableOpacity style={styles.menuItem} onPress={exportarAgenda} activeOpacity={0.8}>
                    <Text style={styles.menuTexto}>Exportar agenda</Text>
                </TouchableOpacity>
            </ScrollView>

            {(planosAtrasados > 0 || planosVencendo > 0) && (
                <TouchableOpacity style={styles.alerta} onPress={() => navigation.navigate('Planos')}>
                    <Text style={styles.alertaTexto}>
                        ⚠️ Planos mensais: {planosAtrasados} atrasado(s) e {planosVencendo} vencendo. Toque para cobrar.
                    </Text>
                </TouchableOpacity>
            )}

            {produtosValidade.length > 0 && (
                <TouchableOpacity style={styles.alerta} onPress={() => navigation.navigate('Estoque')}>
                    <Text style={styles.alertaTexto}>
                        ⚠️ {produtosValidade.length} produto(s) vencendo em até 7 dias ou já vencidos. Toque para ver.
                    </Text>
                </TouchableOpacity>
            )}

            {produtosEstoqueBaixo.length > 0 && (
                <TouchableOpacity style={styles.alertaAmarelo} onPress={() => navigation.navigate('Estoque')}>
                    <Text style={styles.alertaAmareloTexto}>
                        📦 {produtosEstoqueBaixo.length} produto(s) com estoque baixo.
                    </Text>
                </TouchableOpacity>
            )}

            <View style={styles.cards}>
                <View style={styles.card}>
                    <Text style={styles.cardValor}>{fmt(faturamentoHoje)}</Text>
                    <Text style={styles.cardLabel}>Faturamento hoje</Text>
                </View>
                <View style={styles.card}>
                    <Text style={styles.cardValor}>{fmt(faturamentoHoje - saidasHoje)}</Text>
                    <Text style={styles.cardLabel}>Saldo de hoje</Text>
                </View>
            </View>

            <View style={styles.cards}>
                <View style={styles.card}>
                    <Text style={styles.cardValor}>{concluidosHoje}</Text>
                    <Text style={styles.cardLabel}>Atendimentos concluídos</Text>
                </View>
                <View style={styles.card}>
                    <Text style={styles.cardValor}>{agendadosHoje}</Text>
                    <Text style={styles.cardLabel}>Ainda agendados hoje</Text>
                </View>
            </View>

            <View style={styles.resumo}>
                <Text style={styles.resumoTitulo}>Faturamento</Text>
                <Text style={styles.resumoLinha}>Hoje: {fmt(entradasNoPeriodo(inicioHoje))}</Text>
                <Text style={styles.resumoLinha}>Semana: {fmt(entradasNoPeriodo(inicioSemana))}</Text>
                <Text style={styles.resumoLinha}>Mês: {fmt(entradasNoPeriodo(inicioMes))}</Text>
                <Text style={styles.resumoLinha}>Ticket médio de hoje: {fmt(ticketMedio)}</Text>
            </View>

            <View style={styles.resumo}>
                <Text style={styles.resumoTitulo}>Comissão a pagar: {fmt(comissaoPendenteTotal)}</Text>
                {barbeiros.map(b => (
                    <Text key={b.id} style={styles.resumoLinha}>
                        {b.nome}: {fmt(comissaoPendenteBarbeiro(b))}
                    </Text>
                ))}
            </View>

            <View style={styles.resumo}>
                <Text style={styles.resumoTitulo}>⭐ Avaliações recentes</Text>
                {avaliacoes.length === 0 ? (
                    <Text style={styles.resumoLinha}>Nenhuma avaliação ainda.</Text>
                ) : avaliacoes.map(av => (
                    <View key={av.id} style={styles.avaliacaoItem}>
                        <Text style={styles.resumoLinha}>
                            {'⭐'.repeat(av.nota)} {av.barbeiros?.nome || 'Barbeiro'} • {new Date(av.created_at).toLocaleDateString('pt-BR')}
                        </Text>
                        {av.comentario ? (
                            <Text style={styles.avaliacaoComentario}>“{av.comentario}”</Text>
                        ) : null}
                    </View>
                ))}
            </View>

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
    menuBarra: { marginBottom: 16 },
    menuItem: {
        backgroundColor: '#D4AF37', paddingVertical: 10, paddingHorizontal: 16,
        borderRadius: 20, marginRight: 8,
    },
    menuTexto: { color: '#000', fontWeight: 'bold', fontSize: 14 },
    alerta: {
        backgroundColor: '#4A1F1F', borderWidth: 1, borderColor: '#F44336',
        borderRadius: 10, padding: 14, marginBottom: 10,
    },
    alertaTexto: { color: '#FF8A80', fontSize: 13, fontWeight: '600' },
    alertaAmarelo: {
        backgroundColor: '#2A2000', borderWidth: 1, borderColor: '#D4AF37',
        borderRadius: 10, padding: 14, marginBottom: 10,
    },
    alertaAmareloTexto: { color: '#D4AF37', fontSize: 13, fontWeight: '600' },
    cards: { flexDirection: 'row', gap: 10, marginBottom: 12 },
    card: {
        flex: 1, backgroundColor: '#161618', borderRadius: 10, padding: 16,
        borderWidth: 1, borderColor: '#2A2A2A', alignItems: 'center',
    },
    cardValor: { color: '#D4AF37', fontSize: 19, fontWeight: 'bold' },
    cardLabel: { color: '#777', fontSize: 12, marginTop: 4, textAlign: 'center' },
    resumo: {
        backgroundColor: '#161618', borderRadius: 10, padding: 16,
        borderWidth: 1, borderColor: '#2A2A2A', marginBottom: 12,
    },
    resumoTitulo: { color: '#FFF', fontWeight: 'bold', fontSize: 15, marginBottom: 8 },
    resumoLinha: { color: '#BBB', fontSize: 14, marginTop: 2 },
    avaliacaoItem: {
        borderTopWidth: 1, borderTopColor: '#2A2A2A',
        paddingTop: 8, marginTop: 8,
    },
    avaliacaoComentario: { color: '#777', fontSize: 13, marginTop: 2, fontStyle: 'italic' },
    btnSair: {
        borderWidth: 1, borderColor: '#F44336', padding: 16, borderRadius: 10,
        alignItems: 'center', marginTop: 24,
    },
    btnSairTexto: { color: '#F44336', fontWeight: 'bold', fontSize: 15 },
});