import React, { useEffect, useState, useCallback } from 'react';
import {
    View, Text, TextInput, TouchableOpacity, StyleSheet,
    Alert, ScrollView, ActivityIndicator, RefreshControl, Linking,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { supabase } from '../services/supabase';
import { KeyboardAwareScrollView } from 'react-native-keyboard-aware-scroll-view';

function statusPlano(plano) {
    const hoje = new Date();
    const ano = hoje.getFullYear();
    const mes = hoje.getMonth();
    const vencimento = new Date(ano, mes, plano.dia_vencimento);
    const ultimo = plano.ultimo_pagamento ? new Date(plano.ultimo_pagamento + 'T12:00:00') : null;
    const pagouEsteMes = ultimo && ultimo.getFullYear() === ano && ultimo.getMonth() === mes;

    if (pagouEsteMes) return { tipo: 'emdia', texto: '✅ Em dia' };
    const dias = Math.ceil((vencimento - hoje) / 86400000);
    if (dias < 0) return { tipo: 'atrasado', texto: `🔴 Atrasado há ${-dias} dia${-dias > 1 ? 's' : ''}` };
    if (dias === 0) return { tipo: 'vencendo', texto: '🟡 Vence hoje' };
    if (dias <= 3) return { tipo: 'vencendo', texto: `🟡 Vence em ${dias} dia${dias > 1 ? 's' : ''}` };
    return { tipo: 'aguardando', texto: `Vence dia ${plano.dia_vencimento}` };
}

export default function PlanosScreen() {
    const [barbearia, setBarbearia] = useState(null);
    const [barbeiros, setBarbeiros] = useState([]);
    const [planos, setPlanos] = useState([]);
    const [carregando, setCarregando] = useState(true);
    const [nome, setNome] = useState('');
    const [telefone, setTelefone] = useState('');
    const [valor, setValor] = useState('');
    const [dia, setDia] = useState('');
    const [barbeiroId, setBarbeiroId] = useState(null);

    const carregar = useCallback(async () => {
        setCarregando(true);
        const { data: barbearias } = await supabase
            .from('barbearias').select('*').limit(1);
        const b = barbearias?.[0];
        setBarbearia(b);
        if (b) {
            const [{ data: listaBarbeiros }, { data: listaPlanos }] = await Promise.all([
                supabase.from('barbeiros').select('*').eq('barbearia_id', b.id).eq('ativo', true),
                supabase.from('planos').select('*').eq('barbearia_id', b.id).eq('ativo', true).order('dia_vencimento'),
            ]);
            setBarbeiros(listaBarbeiros || []);
            setPlanos(listaPlanos || []);
            if (!barbeiroId && listaBarbeiros?.length) setBarbeiroId(listaBarbeiros[0].id);
        }
        setCarregando(false);
    }, []);

    useFocusEffect(useCallback(() => { carregar(); }, [carregar]));

    const cadastrar = async () => {
        const v = parseFloat(valor.replace(',', '.'));
        const d = parseInt(dia, 10);
        if (!nome.trim() || !telefone.trim()) {
            Alert.alert('Atenção', 'Informe nome e telefone do cliente.');
            return;
        }
        if (!v || v <= 0) {
            Alert.alert('Atenção', 'Informe o valor mensal do plano.');
            return;
        }
        if (!d || d < 1 || d > 28) {
            Alert.alert('Atenção', 'Dia de vencimento entre 1 e 28.');
            return;
        }
        const { error } = await supabase.from('planos').insert({
            barbearia_id: barbearia.id,
            barbeiro_id: barbeiroId,
            cliente_nome: nome.trim(),
            cliente_telefone: telefone.trim(),
            valor: v,
            dia_vencimento: d,
        });
        if (error) {
            Alert.alert('Erro', 'Não consegui cadastrar o plano.');
            return;
        }
        setNome('');
        setTelefone('');
        setValor('');
        setDia('');
        carregar();
    };

    const marcarPago = async (plano) => {
        const hoje = new Date();
        const dataHoje = hoje.toISOString().slice(0, 10);
        await supabase.from('planos')
            .update({ ultimo_pagamento: dataHoje }).eq('id', plano.id);
        await supabase.from('lancamentos_caixa').insert({
            barbearia_id: barbearia.id,
            barbeiro_id: plano.barbeiro_id,
            tipo: 'entrada',
            categoria: 'servico',
            descricao: `Plano mensal — ${plano.cliente_nome}`,
            valor: plano.valor,
            forma_pagamento: 'pix',
        });
        Alert.alert('Pago! 💈', `Plano de ${plano.cliente_nome} lançado no caixa.`);
        carregar();
    };

    const cobrarWhats = (plano) => {
        const numero = plano.cliente_telefone.replace(/\D/g, '');
        const msg = encodeURIComponent(
            `Olá, ${plano.cliente_nome}! Tudo bem? Passando pra lembrar do vencimento do seu plano mensal aqui na ${barbearia.nome} (dia ${plano.dia_vencimento}). Qualquer dúvida é só chamar. Obrigado! 💈`
        );
        Linking.openURL(`https://wa.me/55${numero}?text=${msg}`);
    };

    const fmt = (n) => Number(n).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
    const nomeBarbeiro = (id) => barbeiros.find(b => b.id === id)?.nome || '';

    const atrasados = planos.filter(p => statusPlano(p).tipo === 'atrasado').length;
    const vencendo = planos.filter(p => statusPlano(p).tipo === 'vencendo').length;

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
            <Text style={styles.title}>Planos Mensais</Text>

            {(atrasados > 0 || vencendo > 0) && (
                <View style={styles.alerta}>
                    <Text style={styles.alertaTexto}>
                        ⚠️ {atrasados > 0 ? `${atrasados} atrasado${atrasados > 1 ? 's' : ''}` : ''}
                        {atrasados > 0 && vencendo > 0 ? ' • ' : ''}
                        {vencendo > 0 ? `${vencendo} vencendo` : ''}
                    </Text>
                </View>
            )}

            <Text style={styles.label}>Novo plano</Text>
            <TextInput
                style={styles.input}
                placeholder="Nome do cliente"
                placeholderTextColor="#666"
                value={nome}
                onChangeText={setNome}
            />
            <TextInput
                style={styles.input}
                placeholder="Telefone com DDD"
                placeholderTextColor="#666"
                keyboardType="phone-pad"
                value={telefone}
                onChangeText={setTelefone}
            />
            <View style={styles.linha}>
                <TextInput
                    style={[styles.input, { flex: 1 }]}
                    placeholder="Valor (120,00)"
                    placeholderTextColor="#666"
                    keyboardType="decimal-pad"
                    value={valor}
                    onChangeText={setValor}
                />
                <TextInput
                    style={[styles.input, { flex: 1 }]}
                    placeholder="Dia venc. (1-28)"
                    placeholderTextColor="#666"
                    keyboardType="number-pad"
                    value={dia}
                    onChangeText={setDia}
                />
            </View>

            <Text style={styles.label}>Barbeiro do plano</Text>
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

            <TouchableOpacity style={styles.btn} onPress={cadastrar} activeOpacity={0.8}>
                <Text style={styles.btnTexto}>Cadastrar plano</Text>
            </TouchableOpacity>

            <Text style={styles.label}>Clientes de plano</Text>
            {planos.length === 0 ? (
                <Text style={styles.vazio}>Nenhum plano cadastrado ainda.</Text>
            ) : planos.map(p => {
                const st = statusPlano(p);
                return (
                    <View key={p.id} style={[styles.item, st.tipo === 'atrasado' && styles.itemAtrasado]}>
                        <View style={{ flex: 1 }}>
                            <Text style={styles.itemNome}>{p.cliente_nome}</Text>
                            <Text style={styles.itemDetalhe}>
                                {fmt(p.valor)}/mês • vence dia {p.dia_vencimento}
                                {p.barbeiro_id ? ` • ${nomeBarbeiro(p.barbeiro_id)}` : ''}
                            </Text>
                            <Text style={[styles.itemStatus, st.tipo === 'atrasado' && { color: '#F44336' }, st.tipo === 'vencendo' && { color: '#FFC107' }]}>
                                {st.texto}
                            </Text>
                        </View>
                        <View style={styles.acoes}>
                            <TouchableOpacity style={styles.btnPago} onPress={() => marcarPago(p)}>
                                <Text style={styles.btnPagoTexto}>Pago</Text>
                            </TouchableOpacity>
                            <TouchableOpacity style={styles.btnWhats} onPress={() => cobrarWhats(p)}>
                                <Text style={styles.btnWhatsTexto}>Whats</Text>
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
    alerta: {
        backgroundColor: '#3A1408', borderWidth: 1, borderColor: '#F44336',
        borderRadius: 10, padding: 12, marginTop: 10,
    },
    alertaTexto: { color: '#FFAB91', fontWeight: 'bold' },
    label: { color: '#BBB', fontSize: 13, fontWeight: '600', marginBottom: 8, marginTop: 18 },
    linha: { flexDirection: 'row', gap: 8 },
    linhaWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    input: {
        backgroundColor: '#1C1C1E', color: '#FFF', padding: 14, borderRadius: 10,
        borderWidth: 1, borderColor: '#333', fontSize: 16, marginBottom: 10,
    },
    chipSolto: {
        paddingVertical: 10, paddingHorizontal: 14, alignItems: 'center', borderRadius: 8,
        backgroundColor: '#1C1C1E', borderWidth: 1, borderColor: '#333',
    },
    chipAtivo: { backgroundColor: '#D4AF37', borderColor: '#D4AF37' },
    chipTexto: { color: '#AAA', fontWeight: '600' },
    chipTextoAtivo: { color: '#000', fontWeight: 'bold' },
    btn: {
        backgroundColor: '#D4AF37', padding: 16, borderRadius: 10,
        alignItems: 'center', marginTop: 14,
    },
    btnTexto: { color: '#000', fontWeight: 'bold', fontSize: 16 },
    vazio: { color: '#777', textAlign: 'center', marginTop: 12 },
    item: {
        flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
        backgroundColor: '#161618', borderRadius: 10, padding: 14, marginBottom: 8,
        borderWidth: 1, borderColor: '#2A2A2A',
    },
    itemAtrasado: { borderColor: '#F44336' },
    itemNome: { color: '#FFF', fontWeight: 'bold', fontSize: 15 },
    itemDetalhe: { color: '#777', fontSize: 12, marginTop: 2 },
    itemStatus: { color: '#4CAF50', fontSize: 13, fontWeight: 'bold', marginTop: 4 },
    acoes: { flexDirection: 'row', gap: 6 },
    btnPago: { backgroundColor: '#4CAF50', paddingVertical: 8, paddingHorizontal: 12, borderRadius: 8 },
    btnPagoTexto: { color: '#FFF', fontWeight: 'bold', fontSize: 13 },
    btnWhats: { borderWidth: 1, borderColor: '#25D366', paddingVertical: 8, paddingHorizontal: 12, borderRadius: 8 },
    btnWhatsTexto: { color: '#25D366', fontWeight: 'bold', fontSize: 13 },
});