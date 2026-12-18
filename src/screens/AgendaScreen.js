import React, { useEffect, useState, useCallback } from 'react';
import {
    View, Text, TextInput, TouchableOpacity, StyleSheet,
    Alert, ScrollView, ActivityIndicator, RefreshControl,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { supabase } from '../services/supabase';
import { KeyboardAwareScrollView } from 'react-native-keyboard-aware-scroll-view';

const DIAS_SEMANA = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const MESES = ['JAN', 'FEV', 'MAR', 'ABR', 'MAI', 'JUN', 'JUL', 'AGO', 'SET', 'OUT', 'NOV', 'DEZ'];

function proximosDias(qtd) {
    const dias = [];
    const hoje = new Date();
    hoje.setHours(0, 0, 0, 0);
    for (let i = 0; i < qtd; i++) {
        const d = new Date(hoje);
        d.setDate(d.getDate() + i);
        dias.push(d);
    }
    return dias;
}

export default function AgendaScreen({ navigation }) {
    const [barbearia, setBarbearia] = useState(null);
    const [barbeiros, setBarbeiros] = useState([]);
    const [servicos, setServicos] = useState([]);
    const [agendamentos, setAgendamentos] = useState([]);
    const [carregando, setCarregando] = useState(true);
    const [dataSelecionada, setDataSelecionada] = useState(() => {
        const h = new Date();
        h.setHours(0, 0, 0, 0);
        return h;
    });
    const [nome, setNome] = useState('');
    const [telefone, setTelefone] = useState('');
    const [hora, setHora] = useState('');
    const [barbeiroId, setBarbeiroId] = useState(null);
    const [servicoId, setServicoId] = useState(null);

    const carregar = useCallback(async () => {
        setCarregando(true);
        const { data: barbearias } = await supabase
            .from('barbearias').select('*').limit(1);
        const b = barbearias?.[0];
        setBarbearia(b);
        if (!b) { setCarregando(false); return; }

        const inicio = new Date(dataSelecionada);
        const fim = new Date(dataSelecionada);
        fim.setDate(fim.getDate() + 1);

        const [{ data: listaBarbeiros }, { data: listaServicos }, { data: listaAg }] = await Promise.all([
            supabase.from('barbeiros').select('*').eq('barbearia_id', b.id).eq('ativo', true),
            supabase.from('servicos').select('*').eq('barbearia_id', b.id).eq('ativo', true),
            supabase.from('agendamentos').select('*')
                .eq('barbearia_id', b.id)
                .gte('data_hora', inicio.toISOString())
                .lt('data_hora', fim.toISOString())
                .order('data_hora'),
        ]);
        setBarbeiros(listaBarbeiros || []);
        setServicos(listaServicos || []);
        setAgendamentos(listaAg || []);
        if (!barbeiroId && listaBarbeiros?.length) setBarbeiroId(listaBarbeiros[0].id);
        if (!servicoId && listaServicos?.length) setServicoId(listaServicos[0].id);
        setCarregando(false);
    }, [dataSelecionada]);

    useFocusEffect(useCallback(() => { carregar(); }, [carregar]));

    const agendar = async () => {
        if (!nome.trim() || !telefone.trim()) {
            Alert.alert('Atenção', 'Informe nome e telefone do cliente.');
            return;
        }
        if (!/^\d{1,2}:\d{2}$/.test(hora.trim())) {
            Alert.alert('Atenção', 'Horário no formato HH:MM, ex.: 14:30.');
            return;
        }
        if (!barbeiroId || !servicoId) {
            Alert.alert('Atenção', 'Escolha barbeiro e serviço.');
            return;
        }
        const [h, m] = hora.trim().split(':').map(Number);
        const dataHora = new Date(dataSelecionada);
        dataHora.setHours(h, m, 0, 0);

        const { error } = await supabase.from('agendamentos').insert({
            barbearia_id: barbearia.id,
            barbeiro_id: barbeiroId,
            servico_id: servicoId,
            cliente_nome: nome.trim(),
            cliente_telefone: telefone.trim(),
            data_hora: dataHora.toISOString(),
            status: 'agendado',
        });
        if (error) {
            Alert.alert('Erro', 'Não consegui agendar.');
            return;
        }
        setNome('');
        setTelefone('');
        setHora('');
        carregar();
    };

    const concluir = async (ag) => {
        const servico = servicos.find(s => s.id === ag.servico_id);
        await supabase.from('agendamentos')
            .update({ status: 'concluido' }).eq('id', ag.id);
        if (servico) {
            await supabase.from('lancamentos_caixa').insert({
                barbearia_id: barbearia.id,
                barbeiro_id: ag.barbeiro_id,
                agendamento_id: ag.id,
                tipo: 'entrada',
                categoria: 'servico',
                descricao: `${servico.nome} — ${ag.cliente_nome}`,
                valor: servico.preco,
                forma_pagamento: 'pix',
            });
        }
        Alert.alert('Concluído! 💈', 'Valor lançado no caixa e na comissão.');
        carregar();

        Alert.alert(
            '💈 Antes de fechar',
            'Lembrete: Ofereça algum produto da Barbearia!!!',
            [
                { text: 'Agora não', style: 'cancel' },
                { text: 'Ver estoque', onPress: () => navigation.navigate('Estoque') },
            ]
        );
    };

    const cancelar = async (ag) => {
        await supabase.from('agendamentos')
            .update({ status: 'cancelado' }).eq('id', ag.id);
        carregar();
    };

    const fmt = (n) => Number(n).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
    const nomeBarbeiro = (id) => barbeiros.find(b => b.id === id)?.nome || '';
    const nomeServico = (id) => servicos.find(s => s.id === id)?.nome || '';
    const dias = proximosDias(30);
    const dataFmt = dataSelecionada.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });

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
            <Text style={styles.title}>Agenda</Text>

            <Text style={styles.label}>📅 Escolha o dia</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.barraDatas}>
                {dias.map((d, i) => {
                    const selecionado = d.getTime() === dataSelecionada.getTime();
                    return (
                        <TouchableOpacity
                            key={i}
                            style={[styles.diaCard, selecionado && styles.chipAtivo]}
                            onPress={() => setDataSelecionada(d)}
                        >
                            <Text style={[styles.diaSemana, selecionado && styles.chipTextoAtivo]}>{DIAS_SEMANA[d.getDay()]}</Text>
                            <Text style={[styles.diaNumero, selecionado && styles.chipTextoAtivo]}>{d.getDate()}</Text>
                            <Text style={[styles.diaMes, selecionado && styles.chipTextoAtivo]}>{MESES[d.getMonth()]}</Text>
                        </TouchableOpacity>
                    );
                })}
            </ScrollView>

            <Text style={styles.label}>Horários do dia {dataFmt}</Text>
            {agendamentos.length === 0 ? (
                <Text style={styles.vazio}>Nenhum agendamento nesse dia.</Text>
            ) : agendamentos.map(ag => {
                const horaAg = new Date(ag.data_hora).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
                return (
                    <View key={ag.id} style={styles.item}>
                        <View style={{ flex: 1 }}>
                            <Text style={styles.itemNome}>{horaAg} — {ag.cliente_nome}</Text>
                            <Text style={styles.itemDetalhe}>
                                {nomeBarbeiro(ag.barbeiro_id)} • {nomeServico(ag.servico_id)} • {ag.status}
                            </Text>
                            {ag.cliente_telefone ? (
                                <Text style={styles.itemDetalhe}>📱 {ag.cliente_telefone}</Text>
                            ) : null}
                        </View>
                        {ag.status === 'agendado' && (
                            <View style={styles.acoes}>
                                <TouchableOpacity style={styles.btnConcluir} onPress={() => concluir(ag)}>
                                    <Text style={styles.btnConcluirTexto}>Concluir</Text>
                                </TouchableOpacity>
                                <TouchableOpacity style={styles.btnCancelar} onPress={() => cancelar(ag)}>
                                    <Text style={styles.btnCancelarTexto}>Cancelar</Text>
                                </TouchableOpacity>
                            </View>
                        )}
                    </View>
                );
            })}

            <Text style={styles.label}>Novo agendamento ({dataFmt})</Text>
            <TextInput
                style={styles.input}
                placeholder="Nome do cliente"
                placeholderTextColor="#666"
                value={nome}
                onChangeText={setNome}
            />
            <TextInput
                style={styles.input}
                placeholder="Telefone do cliente"
                placeholderTextColor="#666"
                keyboardType="phone-pad"
                value={telefone}
                onChangeText={setTelefone}
            />
            <TextInput
                style={styles.input}
                placeholder="Horário (HH:MM, ex.: 14:30)"
                placeholderTextColor="#666"
                value={hora}
                onChangeText={setHora}
            />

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

            <Text style={styles.label}>Serviço</Text>
            <View style={styles.linhaWrap}>
                {servicos.map(s => (
                    <TouchableOpacity
                        key={s.id}
                        style={[styles.chipSolto, servicoId === s.id && styles.chipAtivo]}
                        onPress={() => setServicoId(s.id)}
                    >
                        <Text style={[styles.chipTexto, servicoId === s.id && styles.chipTextoAtivo]}>
                            {s.nome} • {fmt(s.preco)}
                        </Text>
                    </TouchableOpacity>
                ))}
            </View>

            <TouchableOpacity style={styles.btn} onPress={agendar} activeOpacity={0.8}>
                <Text style={styles.btnTexto}>Agendar</Text>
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
    title: { fontSize: 26, fontWeight: 'bold', color: '#FFF', marginBottom: 8 },
    label: { color: '#BBB', fontSize: 13, fontWeight: '600', marginBottom: 8, marginTop: 18 },
    barraDatas: { marginBottom: 4 },
    diaCard: {
        width: 62, paddingVertical: 10, alignItems: 'center', borderRadius: 10,
        backgroundColor: '#1C1C1E', borderWidth: 1, borderColor: '#333', marginRight: 8,
    },
    diaSemana: { color: '#AAA', fontSize: 12, fontWeight: '600' },
    diaNumero: { color: '#FFF', fontSize: 20, fontWeight: 'bold', marginVertical: 2 },
    diaMes: { color: '#777', fontSize: 11, fontWeight: '600' },
    chipAtivo: { backgroundColor: '#D4AF37', borderColor: '#D4AF37' },
    chipTexto: { color: '#AAA', fontWeight: '600' },
    chipTextoAtivo: { color: '#000', fontWeight: 'bold' },
    vazio: { color: '#777', textAlign: 'center', marginTop: 12 },
    item: {
        flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
        backgroundColor: '#161618', borderRadius: 10, padding: 14, marginBottom: 8,
        borderWidth: 1, borderColor: '#2A2A2A',
    },
    itemNome: { color: '#FFF', fontWeight: 'bold', fontSize: 15 },
    itemDetalhe: { color: '#777', fontSize: 12, marginTop: 2 },
    acoes: { flexDirection: 'row', gap: 6 },
    btnConcluir: { backgroundColor: '#4CAF50', paddingVertical: 8, paddingHorizontal: 12, borderRadius: 8 },
    btnConcluirTexto: { color: '#FFF', fontWeight: 'bold', fontSize: 13 },
    btnCancelar: { borderWidth: 1, borderColor: '#F44336', paddingVertical: 8, paddingHorizontal: 12, borderRadius: 8 },
    btnCancelarTexto: { color: '#F44336', fontWeight: 'bold', fontSize: 13 },
    input: {
        backgroundColor: '#1C1C1E', color: '#FFF', padding: 14, borderRadius: 10,
        borderWidth: 1, borderColor: '#333', fontSize: 16, marginBottom: 10,
    },
    linhaWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    chipSolto: {
        paddingVertical: 10, paddingHorizontal: 14, alignItems: 'center', borderRadius: 8,
        backgroundColor: '#1C1C1E', borderWidth: 1, borderColor: '#333',
    },
    btn: {
        backgroundColor: '#D4AF37', padding: 16, borderRadius: 10,
        alignItems: 'center', marginTop: 14,
    },
    btnTexto: { color: '#000', fontWeight: 'bold', fontSize: 16 },
});