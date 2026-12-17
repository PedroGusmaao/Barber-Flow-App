import React, { useState, useCallback, useMemo } from 'react';
import {
    View, Text, TextInput, TouchableOpacity, StyleSheet,
    Alert, ActivityIndicator, RefreshControl,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-aware-scroll-view';
import { supabase } from '../services/supabase';

function inicioPeriodo(periodo) {
    const hoje = new Date();
    hoje.setHours(0, 0, 0, 0);

    if (periodo === 'semana') {
        const diaSemana = hoje.getDay();
        const voltar = (diaSemana + 6) % 7;
        hoje.setDate(hoje.getDate() - voltar);
    }

    if (periodo === 'mes') {
        hoje.setDate(1);
    }

    return hoje;
}

const arredondar = (n) => Math.round(Number(n) * 100) / 100;

export default function ComissaoScreen() {
    const [barbearia, setBarbearia] = useState(null);
    const [barbeiros, setBarbeiros] = useState([]);
    const [lancamentos, setLancamentos] = useState([]);
    const [carregando, setCarregando] = useState(true);
    const [periodo, setPeriodo] = useState('hoje');
    const [barbeiroSelecionadoId, setBarbeiroSelecionadoId] = useState(null);
    const [valorPagamento, setValorPagamento] = useState('');
    const [formaPagamento, setFormaPagamento] = useState('pix');
    const [pagando, setPagando] = useState(false);

    const carregar = useCallback(async () => {
        setCarregando(true);

        const { data: barbearias } = await supabase
            .from('barbearias')
            .select('*')
            .limit(1);

        const b = barbearias?.[0];
        setBarbearia(b);

        if (b) {
            const [{ data: listaBarbeiros }, { data: listaLancamentos }] = await Promise.all([
                supabase
                    .from('barbeiros')
                    .select('*')
                    .eq('barbearia_id', b.id)
                    .order('nome'),
                supabase
                    .from('lancamentos_caixa')
                    .select('*')
                    .eq('barbearia_id', b.id)
                    .not('barbeiro_id', 'is', null)
                    .order('created_at', { ascending: false }),
            ]);

            setBarbeiros(listaBarbeiros || []);
            setLancamentos(listaLancamentos || []);
        }

        setCarregando(false);
    }, []);

    useFocusEffect(useCallback(() => { carregar(); }, [carregar]));

    const linhas = useMemo(() => {
        const inicio = inicioPeriodo(periodo);

        return barbeiros.map((barbeiro) => {
            const doBarbeiro = lancamentos.filter(
                (l) => l.barbeiro_id === barbeiro.id
            );

            const servicos = doBarbeiro.filter(
                (l) => l.tipo === 'entrada' && l.categoria === 'servico'
            );

            const servicosPeriodo = servicos.filter(
                (l) => new Date(l.created_at) >= inicio
            );

            const totalServicosPeriodo = servicosPeriodo.reduce(
                (soma, l) => soma + Number(l.valor),
                0
            );

            const comissaoPeriodo = arredondar(
                totalServicosPeriodo * Number(barbeiro.percentual_comissao) / 100
            );

            const comissaoGeradaTotal = arredondar(
                servicos.reduce((soma, l) => soma + Number(l.valor), 0) *
                Number(barbeiro.percentual_comissao) / 100
            );

            const comissaoPagaTotal = arredondar(
                doBarbeiro
                    .filter((l) => l.tipo === 'saida' && l.categoria === 'comissao')
                    .reduce((soma, l) => soma + Number(l.valor), 0)
            );

            const pendente = arredondar(
                Math.max(comissaoGeradaTotal - comissaoPagaTotal, 0)
            );

            return {
                barbeiro,
                atendimentos: servicosPeriodo.length,
                totalServicosPeriodo,
                comissaoPeriodo,
                comissaoGeradaTotal,
                comissaoPagaTotal,
                pendente,
            };
        });
    }, [barbeiros, lancamentos, periodo]);

    const totalPendente = arredondar(
        linhas.reduce((soma, linha) => soma + linha.pendente, 0)
    );

    const linhaSelecionada = linhas.find(
        (linha) => linha.barbeiro.id === barbeiroSelecionadoId
    );

    const historicoPagamentos = lancamentos
        .filter((l) => l.tipo === 'saida' && l.categoria === 'comissao')
        .slice(0, 10);

    const fmt = (n) =>
        Number(n).toLocaleString('pt-BR', {
            style: 'currency',
            currency: 'BRL',
        });

    const nomeBarbeiro = (id) =>
        barbeiros.find((b) => b.id === id)?.nome || 'Barbeiro';

    const selecionarParaPagar = (linha) => {
        setBarbeiroSelecionadoId(linha.barbeiro.id);
        setValorPagamento(linha.pendente.toFixed(2).replace('.', ','));
        setFormaPagamento('pix');
    };

    const executarPagamento = async () => {
        if (!linhaSelecionada) return;

        const valor = arredondar(
            parseFloat(valorPagamento.replace(',', '.'))
        );

        setPagando(true);

        const { error } = await supabase.from('lancamentos_caixa').insert({
            barbearia_id: barbearia.id,
            barbeiro_id: linhaSelecionada.barbeiro.id,
            tipo: 'saida',
            categoria: 'comissao',
            descricao: `Comissão — ${linhaSelecionada.barbeiro.nome}`,
            valor,
            forma_pagamento: formaPagamento,
        });

        setPagando(false);

        if (error) {
            Alert.alert('Erro', 'Não consegui registrar o pagamento da comissão.');
            return;
        }

        Alert.alert(
            'Comissão paga! 💈',
            `${fmt(valor)} para ${linhaSelecionada.barbeiro.nome}. A saída já entrou no caixa.`
        );

        setValorPagamento('');
        carregar();
    };

    const confirmarPagamento = () => {
        if (!linhaSelecionada) {
            Alert.alert('Atenção', 'Selecione um barbeiro para pagar.');
            return;
        }

        const valor = arredondar(
            parseFloat(valorPagamento.replace(',', '.'))
        );

        if (!valor || valor <= 0) {
            Alert.alert('Atenção', 'Informe um valor válido.');
            return;
        }

        if (valor > linhaSelecionada.pendente + 0.01) {
            Alert.alert(
                'Atenção',
                `O valor é maior que o pendente de ${fmt(linhaSelecionada.pendente)}.`
            );
            return;
        }

        Alert.alert(
            'Confirmar pagamento',
            `Pagar ${fmt(valor)} para ${linhaSelecionada.barbeiro.nome} via ${formaPagamento === 'pix' ? 'Pix' : 'dinheiro'}?`,
            [
                { text: 'Cancelar', style: 'cancel' },
                { text: 'Pagar', onPress: executarPagamento },
            ]
        );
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
            refreshControl={
                <RefreshControl
                    refreshing={false}
                    onRefresh={carregar}
                    tintColor="#D4AF37"
                />
            }
            enableOnAndroid
            extraScrollHeight={90}
            keyboardShouldPersistTaps="handled"
        >
            <Text style={styles.badge}>💈 {barbearia?.nome}</Text>
            <Text style={styles.title}>Comissões</Text>

            <View style={styles.cardPendente}>
                <Text style={styles.cardPendenteLabel}>Total pendente para pagar</Text>
                <Text style={styles.cardPendenteValor}>{fmt(totalPendente)}</Text>
            </View>

            <Text style={styles.label}>Período da comissão gerada</Text>
            <View style={styles.linhaWrap}>
                {[
                    { id: 'hoje', texto: 'Hoje' },
                    { id: 'semana', texto: 'Semana' },
                    { id: 'mes', texto: 'Mês' },
                ].map((opcao) => (
                    <TouchableOpacity
                        key={opcao.id}
                        style={[
                            styles.chip,
                            periodo === opcao.id && styles.chipAtivo,
                        ]}
                        onPress={() => setPeriodo(opcao.id)}
                    >
                        <Text
                            style={[
                                styles.chipTexto,
                                periodo === opcao.id && styles.chipTextoAtivo,
                            ]}
                        >
                            {opcao.texto}
                        </Text>
                    </TouchableOpacity>
                ))}
            </View>

            <Text style={styles.label}>Barbeiros</Text>

            {linhas.length === 0 ? (
                <Text style={styles.vazio}>Nenhum barbeiro cadastrado.</Text>
            ) : (
                linhas.map((linha) => (
                    <View key={linha.barbeiro.id} style={styles.item}>
                        <Text style={styles.itemNome}>
                            {linha.barbeiro.nome}
                            {!linha.barbeiro.ativo ? ' • desativado' : ''}
                        </Text>

                        <Text style={styles.itemDetalhe}>
                            Comissão de {linha.barbeiro.percentual_comissao}% •{' '}
                            {linha.atendimentos} atendimento(s) no período
                        </Text>

                        <Text style={styles.itemDetalhe}>
                            Serviços no período: {fmt(linha.totalServicosPeriodo)}
                        </Text>

                        <Text style={styles.itemDetalhe}>
                            Comissão gerada no período: {fmt(linha.comissaoPeriodo)}
                        </Text>

                        <Text
                            style={[
                                styles.pendente,
                                linha.pendente <= 0 && styles.emDia,
                            ]}
                        >
                            {linha.pendente > 0
                                ? `Pendente para receber: ${fmt(linha.pendente)}`
                                : '✅ Comissão em dia'}
                        </Text>

                        {linha.pendente > 0 && (
                            <TouchableOpacity
                                style={styles.btnSelecionar}
                                onPress={() => selecionarParaPagar(linha)}
                            >
                                <Text style={styles.btnSelecionarTexto}>
                                    Pagar comissão
                                </Text>
                            </TouchableOpacity>
                        )}
                    </View>
                ))
            )}

            {linhaSelecionada && linhaSelecionada.pendente > 0 && (
                <>
                    <Text style={styles.label}>
                        Pagar {linhaSelecionada.barbeiro.nome}
                    </Text>

                    <TextInput
                        style={styles.input}
                        placeholder="Valor do pagamento"
                        placeholderTextColor="#666"
                        keyboardType="decimal-pad"
                        value={valorPagamento}
                        onChangeText={setValorPagamento}
                    />

                    <Text style={styles.label}>Forma de pagamento</Text>
                    <View style={styles.linhaWrap}>
                        {[
                            { id: 'pix', texto: 'Pix' },
                            { id: 'dinheiro', texto: 'Dinheiro' },
                        ].map((opcao) => (
                            <TouchableOpacity
                                key={opcao.id}
                                style={[
                                    styles.chip,
                                    formaPagamento === opcao.id && styles.chipAtivo,
                                ]}
                                onPress={() => setFormaPagamento(opcao.id)}
                            >
                                <Text
                                    style={[
                                        styles.chipTexto,
                                        formaPagamento === opcao.id && styles.chipTextoAtivo,
                                    ]}
                                >
                                    {opcao.texto}
                                </Text>
                            </TouchableOpacity>
                        ))}
                    </View>

                    <TouchableOpacity
                        style={styles.btnPagar}
                        onPress={confirmarPagamento}
                        disabled={pagando}
                        activeOpacity={0.8}
                    >
                        {pagando ? (
                            <ActivityIndicator color="#000" />
                        ) : (
                            <Text style={styles.btnPagarTexto}>
                                Confirmar pagamento
                            </Text>
                        )}
                    </TouchableOpacity>
                </>
            )}

            <Text style={styles.label}>Últimos pagamentos de comissão</Text>

            {historicoPagamentos.length === 0 ? (
                <Text style={styles.vazio}>
                    Nenhum pagamento de comissão registrado ainda.
                </Text>
            ) : (
                historicoPagamentos.map((pagamento) => (
                    <View key={pagamento.id} style={styles.itemHistorico}>
                        <View style={{ flex: 1 }}>
                            <Text style={styles.itemNome}>
                                {nomeBarbeiro(pagamento.barbeiro_id)}
                            </Text>
                            <Text style={styles.itemDetalhe}>
                                {new Date(pagamento.created_at).toLocaleDateString('pt-BR')} •{' '}
                                {pagamento.forma_pagamento === 'pix' ? 'Pix' : 'Dinheiro'}
                            </Text>
                        </View>
                        <Text style={styles.valorPago}>-{fmt(pagamento.valor)}</Text>
                    </View>
                ))
            )}
        </KeyboardAwareScrollView>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#0F0F10' },
    centro: { alignItems: 'center', justifyContent: 'center' },
    scroll: { padding: 24, paddingTop: 40, paddingBottom: 60 },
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
    title: {
        fontSize: 26,
        fontWeight: 'bold',
        color: '#FFF',
        marginBottom: 8,
    },
    cardPendente: {
        backgroundColor: '#1C1C1E',
        borderWidth: 1,
        borderColor: '#D4AF37',
        borderRadius: 12,
        padding: 16,
        marginTop: 10,
    },
    cardPendenteLabel: { color: '#BBB', fontSize: 13 },
    cardPendenteValor: {
        color: '#D4AF37',
        fontSize: 28,
        fontWeight: 'bold',
        marginTop: 4,
    },
    label: {
        color: '#BBB',
        fontSize: 13,
        fontWeight: '600',
        marginBottom: 8,
        marginTop: 18,
    },
    linhaWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    chip: {
        paddingVertical: 10,
        paddingHorizontal: 14,
        alignItems: 'center',
        borderRadius: 8,
        backgroundColor: '#1C1C1E',
        borderWidth: 1,
        borderColor: '#333',
    },
    chipAtivo: { backgroundColor: '#D4AF37', borderColor: '#D4AF37' },
    chipTexto: { color: '#AAA', fontWeight: '600' },
    chipTextoAtivo: { color: '#000', fontWeight: 'bold' },
    vazio: { color: '#777', textAlign: 'center', marginTop: 12 },
    item: {
        backgroundColor: '#161618',
        borderRadius: 12,
        padding: 16,
        marginBottom: 10,
        borderWidth: 1,
        borderColor: '#2A2A2A',
    },
    itemNome: { color: '#FFF', fontWeight: 'bold', fontSize: 16 },
    itemDetalhe: { color: '#999', fontSize: 13, marginTop: 4 },
    pendente: {
        color: '#FFC107',
        fontWeight: 'bold',
        fontSize: 15,
        marginTop: 10,
    },
    emDia: { color: '#4CAF50' },
    btnSelecionar: {
        backgroundColor: '#4CAF50',
        padding: 13,
        borderRadius: 10,
        alignItems: 'center',
        marginTop: 12,
    },
    btnSelecionarTexto: {
        color: '#FFF',
        fontWeight: 'bold',
        fontSize: 15,
    },
    input: {
        backgroundColor: '#1C1C1E',
        color: '#FFF',
        padding: 14,
        borderRadius: 10,
        borderWidth: 1,
        borderColor: '#333',
        fontSize: 16,
        marginBottom: 10,
    },
    btnPagar: {
        backgroundColor: '#D4AF37',
        padding: 16,
        borderRadius: 10,
        alignItems: 'center',
        marginTop: 14,
    },
    btnPagarTexto: { color: '#000', fontWeight: 'bold', fontSize: 16 },
    itemHistorico: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        backgroundColor: '#161618',
        borderRadius: 10,
        padding: 14,
        marginBottom: 8,
        borderWidth: 1,
        borderColor: '#2A2A2A',
    },
    valorPago: { color: '#F44336', fontWeight: 'bold', fontSize: 15 },
});