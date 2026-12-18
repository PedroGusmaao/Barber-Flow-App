import React, { useEffect, useState, useCallback } from 'react';
import {
    View, Text, TextInput, TouchableOpacity, StyleSheet,
    Alert, ScrollView, ActivityIndicator, RefreshControl,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { supabase } from '../services/supabase';
import { KeyboardAwareScrollView } from 'react-native-keyboard-aware-scroll-view';

export default function EstoqueScreen() {
    const [barbearia, setBarbearia] = useState(null);
    const [produtos, setProdutos] = useState([]);
    const [carregando, setCarregando] = useState(true);
    const [nome, setNome] = useState('');
    const [preco, setPreco] = useState('');
    const [quantidade, setQuantidade] = useState('');
    const [validade, setValidade] = useState('');

    const carregar = useCallback(async () => {
        setCarregando(true);
        const { data: barbearias } = await supabase
            .from('barbearias').select('*').limit(1);
        const b = barbearias?.[0];
        setBarbearia(b);
        if (b) {
            const { data } = await supabase
                .from('produtos').select('*')
                .eq('barbearia_id', b.id).eq('ativo', true)
                .order('nome');
            setProdutos(data || []);
        }
        setCarregando(false);
    }, []);

    useFocusEffect(useCallback(() => { carregar(); }, [carregar]));

    const converterValidade = (texto) => {
        const numeros = texto.replace(/\D/g, '');
        if (!numeros) return null;
        if (numeros.length !== 8) return undefined;

        const dia = Number(numeros.slice(0, 2));
        const mes = Number(numeros.slice(2, 4));
        const ano = Number(numeros.slice(4, 8));
        const data = new Date(ano, mes - 1, dia);

        if (
            data.getFullYear() !== ano ||
            data.getMonth() !== mes - 1 ||
            data.getDate() !== dia
        ) {
            return undefined;
        }

        return `${ano}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;
    };

    const infoValidade = (produto) => {
        if (!produto.validade) return null;

        const hoje = new Date();
        hoje.setHours(0, 0, 0, 0);
        const vencimento = new Date(produto.validade + 'T00:00:00');
        const dias = Math.ceil((vencimento - hoje) / 86400000);

        if (dias < 0) return `🔴 Vencido há ${-dias} dia(s)`;
        if (dias === 0) return '🔴 Vence hoje';
        if (dias <= 30) return `🟡 Vence em ${dias} dia(s)`;
        return `Validade: ${vencimento.toLocaleDateString('pt-BR')}`;
    };

    const diasParaVencer = (produto) => {
        if (!produto.validade) return null;
        const hoje = new Date();
        hoje.setHours(0, 0, 0, 0);
        const vencimento = new Date(produto.validade + 'T00:00:00');
        return Math.ceil((vencimento - hoje) / 86400000);
    };

    const cadastrar = async () => {
        const p = parseFloat(preco.replace(',', '.'));
        const q = parseInt(quantidade, 10) || 0;

        if (!nome.trim() || !p || p <= 0) {
            Alert.alert('Atenção', 'Informe nome e preço do produto.');
            return;
        }

        const validadeISO = converterValidade(validade);
        if (validadeISO === undefined) {
            Alert.alert('Validade inválida', 'Informe a validade no formato DD/MM/AAAA.');
            return;
        }

        const { error } = await supabase.from('produtos').insert({
            barbearia_id: barbearia.id,
            nome: nome.trim(),
            preco_venda: p,
            quantidade_estoque: q,
            validade: validadeISO,
        });

        if (error) {
            Alert.alert('Erro', 'Não consegui cadastrar o produto.');
            return;
        }

        setNome('');
        setPreco('');
        setQuantidade('');
        setValidade('');
        carregar();
    };

    const movimentar = async (produto, tipo) => {
        if (tipo === 'venda' && produto.quantidade_estoque <= 0) {
            Alert.alert('Sem estoque', 'Esse produto acabou.');
            return;
        }
        const novaQtd = tipo === 'entrada'
            ? produto.quantidade_estoque + 1
            : produto.quantidade_estoque - 1;

        await supabase.from('produtos')
            .update({ quantidade_estoque: novaQtd }).eq('id', produto.id);
        await supabase.from('movimentacoes_estoque').insert({
            produto_id: produto.id, tipo, quantidade: 1,
        });

        if (tipo === 'venda') {
            await supabase.from('lancamentos_caixa').insert({
                barbearia_id: barbearia.id,
                tipo: 'entrada',
                categoria: 'produto',
                descricao: `Venda: ${produto.nome}`,
                valor: produto.preco_venda,
                forma_pagamento: 'pix',
            });
            Alert.alert('Vendido! 💈', `${produto.nome} lançado no caixa.`);
        }
        carregar();
    };

    const fmt = (n) => Number(n).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

    if (carregando) {
        return (
            <View style={[styles.container, styles.centro]}>
                <ActivityIndicator color="#D4AF37" size="large" />
            </View>
        );
    }

    const alertasValidade = produtos.filter((p) => {
        const dias = diasParaVencer(p);
        return dias !== null && dias <= 7;
    });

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
            <Text style={styles.title}>Estoque</Text>

            <Text style={styles.label}>Novo produto</Text>
            <TextInput
                style={styles.input}
                placeholder="Nome (ex.: Pomada modeladora)"
                placeholderTextColor="#666"
                value={nome}
                onChangeText={setNome}
            />
            <View style={styles.linha}>
                <TextInput
                    style={[styles.input, { flex: 1 }]}
                    placeholder="Preço (35,00)"
                    placeholderTextColor="#666"
                    keyboardType="decimal-pad"
                    value={preco}
                    onChangeText={setPreco}
                />
                <TextInput
                    style={[styles.input, { flex: 1 }]}
                    placeholder="Qtd inicial"
                    placeholderTextColor="#666"
                    keyboardType="number-pad"
                    value={quantidade}
                    onChangeText={setQuantidade}
                />
                <TextInput
                    style={styles.input}
                    placeholder="Validade (DD/MM/AAAA)"
                    placeholderTextColor="#888"
                    value={validade}
                    keyboardType="numeric"
                    maxLength={10}
                    onChangeText={(texto) => {
                        const numeros = texto.replace(/\D/g, '').slice(0, 8);
                        const formatado = numeros
                            .replace(/(\d{2})(\d)/, '$1/$2')
                            .replace(/(\d{2}\/\d{2})(\d)/, '$1/$2');
                        setValidade(formatado);
                    }}
                />
            </View>
            <TouchableOpacity style={styles.btn} onPress={cadastrar} activeOpacity={0.8}>
                <Text style={styles.btnTexto}>Cadastrar produto</Text>
            </TouchableOpacity>

            {alertasValidade.length > 0 && (
                <View style={{ backgroundColor: '#4A1F1F', borderColor: '#F44336', borderWidth: 1, borderRadius: 10, padding: 14, marginTop: 16, marginBottom: 16 }}>
                    <Text style={{ color: '#FF8A80', fontWeight: 'bold', fontSize: 16 }}>
                        ⚠️ Produtos vencendo ou vencidos
                    </Text>
                    {alertasValidade.map((p) => (
                        <Text key={p.id} style={{ color: '#FFF', marginTop: 6 }}>
                            {p.nome} — {infoValidade(p)}
                        </Text>
                    ))}
                </View>
            )}

            <Text style={styles.label}>Produtos</Text>
            {produtos.length === 0 ? (
                <Text style={styles.vazio}>Nenhum produto cadastrado ainda.</Text>
            ) : produtos.map(p => {
                const baixo = p.quantidade_estoque <= p.estoque_minimo;
                return (
                    <View key={p.id} style={styles.item}>
                        <View style={{ flex: 1 }}>
                            <Text style={styles.itemNome}>{p.nome}</Text>
                            <Text style={[styles.itemDetalhe, baixo && { color: '#F44336' }]}>
                                {fmt(p.preco_venda)} • {p.quantidade_estoque} em estoque{baixo ? ' ⚠️ baixo' : ''}
                            </Text>
                            {infoValidade(p) && (
                                <Text style={{ color: '#FFD54F', marginTop: 4 }}>
                                    {infoValidade(p)}
                                </Text>
                            )}
                        </View>
                        <View style={styles.acoes}>
                            <TouchableOpacity style={styles.btnVender} onPress={() => movimentar(p, 'venda')}>
                                <Text style={styles.btnVenderTexto}>Vender</Text>
                            </TouchableOpacity>
                            <TouchableOpacity style={styles.btnEntrada} onPress={() => movimentar(p, 'entrada')}>
                                <Text style={styles.btnEntradaTexto}>+1</Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                );
            })}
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
    title: { fontSize: 26, fontWeight: 'bold', color: '#FFF', marginBottom: 8 },
    label: { color: '#BBB', fontSize: 13, fontWeight: '600', marginBottom: 8, marginTop: 18 },
    linha: { flexDirection: 'row', gap: 8 },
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
    itemNome: { color: '#FFF', fontWeight: 'bold', fontSize: 15 },
    itemDetalhe: { color: '#777', fontSize: 12, marginTop: 2 },
    acoes: { flexDirection: 'row', gap: 6 },
    btnVender: { backgroundColor: '#4CAF50', paddingVertical: 8, paddingHorizontal: 12, borderRadius: 8 },
    btnVenderTexto: { color: '#FFF', fontWeight: 'bold', fontSize: 13 },
    btnEntrada: { borderWidth: 1, borderColor: '#D4AF37', paddingVertical: 8, paddingHorizontal: 12, borderRadius: 8 },
    btnEntradaTexto: { color: '#D4AF37', fontWeight: 'bold', fontSize: 13 },
});