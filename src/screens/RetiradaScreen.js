import React, { useState, useCallback, useMemo } from 'react';
import {
    View, Text, TextInput, TouchableOpacity, StyleSheet,
    Alert, ActivityIndicator, RefreshControl,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-aware-scroll-view';
import { supabase } from '../services/supabase';

const arredondar = (n) => Math.round(Number(n) * 100) / 100;

export default function RetiradaScreen() {
    const [barbearia, setBarbearia] = useState(null);
    const [lancamentos, setLancamentos] = useState([]);
    const [carregando, setCarregando] = useState(true);
    const [valor, setValor] = useState('');
    const [motivo, setMotivo] = useState('');
    const [formaPagamento, setFormaPagamento] = useState('pix');
    const [retirando, setRetirando] = useState(false);

    const carregar = useCallback(async () => {
        setCarregando(true);

        const { data: barbearias } = await supabase
            .from('barbearias')
            .select('*')
            .limit(1);

        const b = barbearias?.[0];
        setBarbearia(b);

        if (b) {
            const { data } = await supabase
                .from('lancamentos_caixa')
                .select('*')
                .eq('barbearia_id', b.id)
                .order('created_at', { ascending: false });

            setLancamentos(data || []);
        }

        setCarregando(false);
    }, []);

    useFocusEffect(useCallback(() => { carregar(); }, [carregar]));

    const { saldoTotal, saldoHoje, historico } = useMemo(() => {
        const inicioHoje = new Date();
        inicioHoje.setHours(0, 0, 0, 0);

        let total = 0;
        let hoje = 0;

        lancamentos.forEach((l) => {
            const valorLancamento = Number(l.valor);
            const sinal = l.tipo === 'entrada' ? valorLancamento : -valorLancamento;

            total += sinal;

            if (new Date(l.created_at) >= inicioHoje) {
                hoje += sinal;
            }
        });

        return {
            saldoTotal: arredondar(total),
            saldoHoje: arredondar(hoje),
            historico: lancamentos
                .filter((l) => l.tipo === 'saida' && l.categoria === 'retirada')
                .slice(0, 10),
        };
    }, [lancamentos]);

    const fmt = (n) =>
        Number(n).toLocaleString('pt-BR', {
            style: 'currency',
            currency: 'BRL',
        });

    const executarRetirada = async () => {
        const valorRetirada = arredondar(
            parseFloat(valor.replace(',', '.'))
        );

        setRetirando(true);

        const descricao = motivo.trim()
            ? `Retirada do dono — ${motivo.trim()}`
            : 'Retirada do dono';

        const { error } = await supabase.from('lancamentos_caixa').insert({
            barbearia_id: barbearia.id,
            tipo: 'saida',
            categoria: 'retirada',
            descricao,
            valor: valorRetirada,
            forma_pagamento: formaPagamento,
        });

        setRetirando(false);

        if (error) {
            Alert.alert('Erro', 'Não consegui registrar a retirada.');
            return;
        }

        Alert.alert(
            'Retirada registrada! 💈',
            `${fmt(valorRetirada)} saiu do caixa.`
        );

        setValor('');
        setMotivo('');
        carregar();
    };

    const confirmarRetirada = () => {
        const valorRetirada = arredondar(
            parseFloat(valor.replace(',', '.'))
        );

        if (!valorRetirada || valorRetirada <= 0) {
            Alert.alert('Atenção', 'Informe um valor válido para retirar.');
            return;
        }

        if (valorRetirada > saldoTotal + 0.01) {
            Alert.alert(
                'Atenção',
                `O valor é maior que o saldo registrado de ${fmt(saldoTotal)}.`
            );
            return;
        }

        Alert.alert(
            'Confirmar retirada',
            `Retirar ${fmt(valorRetirada)} do caixa via ${formaPagamento === 'pix' ? 'Pix' : 'dinheiro'}?`,
            [
                { text: 'Cancelar', style: 'cancel' },
                { text: 'Retirar', onPress: executarRetirada },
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
            <Text style={styles.title}>Retirada do dono</Text>

            <View style={styles.cardSaldo}>
                <Text style={styles.cardLabel}>Saldo total registrado</Text>
                <Text style={styles.cardValor}>{fmt(saldoTotal)}</Text>
                <Text style={styles.cardDetalhe}>
                    Saldo de hoje: {fmt(saldoHoje)}
                </Text>
            </View>

            <Text style={styles.label}>Valor da retirada</Text>
            <TextInput
                style={styles.input}
                placeholder="Ex.: 100,00"
                placeholderTextColor="#666"
                keyboardType="decimal-pad"
                value={valor}
                onChangeText={setValor}
            />

            <Text style={styles.label}>Motivo (opcional)</Text>
            <TextInput
                style={styles.input}
                placeholder="Ex.: retirada da semana"
                placeholderTextColor="#666"
                value={motivo}
                onChangeText={setMotivo}
            />

            <Text style={styles.label}>Forma da retirada</Text>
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
                style={styles.btn}
                onPress={confirmarRetirada}
                disabled={retirando}
                activeOpacity={0.8}
            >
                {retirando ? (
                    <ActivityIndicator color="#000" />
                ) : (
                    <Text style={styles.btnTexto}>Confirmar retirada</Text>
                )}
            </TouchableOpacity>

            <Text style={styles.label}>Últimas retiradas</Text>

            {historico.length === 0 ? (
                <Text style={styles.vazio}>
                    Nenhuma retirada registrada ainda.
                </Text>
            ) : (
                historico.map((retirada) => (
                    <View key={retirada.id} style={styles.item}>
                        <View style={{ flex: 1 }}>
                            <Text style={styles.itemNome}>{retirada.descricao}</Text>
                            <Text style={styles.itemDetalhe}>
                                {new Date(retirada.created_at).toLocaleDateString('pt-BR')} •{' '}
                                {retirada.forma_pagamento === 'pix' ? 'Pix' : 'Dinheiro'}
                            </Text>
                        </View>
                        <Text style={styles.valorRetirada}>
                            -{fmt(retirada.valor)}
                        </Text>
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
    cardSaldo: {
        backgroundColor: '#1C1C1E',
        borderWidth: 1,
        borderColor: '#D4AF37',
        borderRadius: 12,
        padding: 16,
        marginTop: 10,
    },
    cardLabel: { color: '#BBB', fontSize: 13 },
    cardValor: {
        color: '#D4AF37',
        fontSize: 28,
        fontWeight: 'bold',
        marginTop: 4,
    },
    cardDetalhe: { color: '#999', fontSize: 13, marginTop: 4 },
    label: {
        color: '#BBB',
        fontSize: 13,
        fontWeight: '600',
        marginBottom: 8,
        marginTop: 18,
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
    btn: {
        backgroundColor: '#D4AF37',
        padding: 16,
        borderRadius: 10,
        alignItems: 'center',
        marginTop: 14,
    },
    btnTexto: { color: '#000', fontWeight: 'bold', fontSize: 16 },
    vazio: { color: '#777', textAlign: 'center', marginTop: 12 },
    item: {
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
    itemNome: { color: '#FFF', fontWeight: 'bold', fontSize: 15 },
    itemDetalhe: { color: '#777', fontSize: 12, marginTop: 2 },
    valorRetirada: { color: '#F44336', fontWeight: 'bold', fontSize: 15 },
});