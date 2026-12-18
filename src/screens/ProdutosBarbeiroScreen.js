import React, { useState, useCallback } from 'react';
import {
    View, Text, TouchableOpacity, StyleSheet,
    Alert, ActivityIndicator, RefreshControl,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { supabase } from '../services/supabase';
import { KeyboardAwareScrollView } from 'react-native-keyboard-aware-scroll-view';

export default function ProdutosBarbeiroScreen() {
    const [barbeiro, setBarbeiro] = useState(null);
    const [produtos, setProdutos] = useState([]);
    const [carregando, setCarregando] = useState(true);

    const carregar = useCallback(async () => {
        setCarregando(true);
        const { data: meuBarbeiro } = await supabase.rpc('vincular_barbeiro');
        setBarbeiro(meuBarbeiro);
        if (meuBarbeiro && meuBarbeiro.id) {
            const { data } = await supabase.from('produtos')
                .select('*')
                .eq('barbearia_id', meuBarbeiro.barbearia_id)
                .eq('ativo', true)
                .order('nome');
            setProdutos(data || []);
        }
        setCarregando(false);
    }, []);

    useFocusEffect(useCallback(() => { carregar(); }, [carregar]));

    const vender = async (produto) => {
        if (produto.quantidade_estoque <= 0) {
            Alert.alert('Sem estoque', 'Esse produto acabou.');
            return;
        }
        const { error } = await supabase.from('produtos')
            .update({ quantidade_estoque: produto.quantidade_estoque - 1 })
            .eq('id', produto.id);
        if (error) {
            Alert.alert('Erro', 'Não consegui baixar o estoque.');
            return;
        }
        await supabase.from('movimentacoes_estoque').insert({
            produto_id: produto.id,
            tipo: 'venda',
            quantidade: 1,
        });
        const { error: erroCaixa } = await supabase.from('lancamentos_caixa').insert({
            barbearia_id: barbeiro.barbearia_id,
            barbeiro_id: barbeiro.id,
            tipo: 'entrada',
            categoria: 'produto',
            descricao: `Venda: ${produto.nome}`,
            valor: produto.preco_venda,
            forma_pagamento: 'pix',
        });
        if (erroCaixa) {
            Alert.alert('Atenção', 'Estoque baixou, mas a venda não entrou no caixa. Avise o dono.');
            carregar();
            return;
        }
        Alert.alert('Venda registrada! 💈', `${produto.nome} vendido e lançado no caixa.`);
        carregar();
    };

    const fmt = (n) => Number(n || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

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
            <Text style={styles.title}>Produtos da loja</Text>
            <Text style={styles.subtitle}>Ofereça pro cliente e registre a venda aqui.</Text>

            {produtos.length === 0 ? (
                <Text style={styles.itemDetalhe}>Nenhum produto cadastrado.</Text>
            ) : produtos.map(p => (
                <View key={p.id} style={styles.item}>
                    <View style={{ flex: 1 }}>
                        <Text style={styles.itemNome}>{p.nome}</Text>
                        <Text style={styles.itemDetalhe}>
                            {fmt(p.preco_venda)} • estoque: {p.quantidade_estoque}
                        </Text>
                    </View>
                    <TouchableOpacity style={styles.btnVender} onPress={() => vender(p)}>
                        <Text style={styles.btnVenderTexto}>Vender</Text>
                    </TouchableOpacity>
                </View>
            ))}
        </KeyboardAwareScrollView>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#0F0F10' },
    centro: { alignItems: 'center', justifyContent: 'center' },
    scroll: { padding: 24, paddingTop: 40, paddingBottom: 60 },
    title: { fontSize: 26, fontWeight: 'bold', color: '#FFF' },
    subtitle: { color: '#777', fontSize: 13, marginTop: 4, marginBottom: 16 },
    item: {
        flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
        backgroundColor: '#161618', borderRadius: 10, padding: 14, marginBottom: 8,
        borderWidth: 1, borderColor: '#2A2A2A',
    },
    itemNome: { color: '#FFF', fontWeight: 'bold', fontSize: 15 },
    itemDetalhe: { color: '#777', fontSize: 12, marginTop: 2 },
    btnVender: { backgroundColor: '#4CAF50', paddingVertical: 8, paddingHorizontal: 12, borderRadius: 8 },
    btnVenderTexto: { color: '#FFF', fontWeight: 'bold', fontSize: 13 },
});