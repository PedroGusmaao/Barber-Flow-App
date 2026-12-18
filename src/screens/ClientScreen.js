import React, { useEffect, useState, useCallback } from 'react';
import {
    View, Text, TextInput, TouchableOpacity, StyleSheet,
    Alert, ScrollView, ActivityIndicator,
} from 'react-native';
import { supabase } from '../services/supabase';
import { KeyboardAwareScrollView } from 'react-native-keyboard-aware-scroll-view';

const HORARIOS = ['09:00', '10:00', '11:00', '13:00', '14:00', '15:00', '16:00', '17:00', '18:00', '19:00'];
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

function dataISO(d) {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export default function ClientScreen({ navigation, route }) {
    const barbeariaIdParam = route?.params?.barbeariaId;
    const [barbearia, setBarbearia] = useState(null);
    const [barbeiros, setBarbeiros] = useState([]);
    const [servicos, setServicos] = useState([]);
    const [bloqueios, setBloqueios] = useState([]);
    const [medias, setMedias] = useState([]);
    const [barbeiroId, setBarbeiroId] = useState(null);
    const [servicoId, setServicoId] = useState(null);
    const [dataSelecionada, setDataSelecionada] = useState(() => {
        const h = new Date();
        h.setHours(0, 0, 0, 0);
        return h;
    });
    const [hora, setHora] = useState(null);
    const [nome, setNome] = useState('');
    const [telefone, setTelefone] = useState('');
    const [carregando, setCarregando] = useState(true);
    const [agendando, setAgendando] = useState(false);
    const [ocupados, setOcupados] = useState([]);

    const carregar = useCallback(async () => {
        setCarregando(true);

        const { data: { user } } = await supabase.auth.getUser();
        if (user) {
            const { data: perfil } = await supabase.from('clientes')
                .select('*').eq('id', user.id).limit(1);
            if (perfil?.[0]) {
                setNome(perfil[0].nome || '');
                setTelefone(perfil[0].telefone || '');
            }
        }

        let consulta = supabase.from('barbearias').select('*');
        if (barbeariaIdParam) {
            consulta = consulta.eq('id', barbeariaIdParam);
        } else {
            consulta = consulta.order('nome');
        }
        const { data } = await consulta.limit(1);
        setBarbearia(data?.[0] || null);
        setCarregando(false);
    }, [barbeariaIdParam]);

    useEffect(() => { carregar(); }, [carregar]);

    useEffect(() => {
        if (!barbearia) return;
        (async () => {
            const hojeISO = dataISO(new Date());
            const [
                { data: listaBarbeiros },
                { data: listaServicos },
                { data: listaBloqueios },
                { data: listaMedias },
            ] = await Promise.all([
                supabase.from('barbeiros').select('*').eq('barbearia_id', barbearia.id).eq('ativo', true),
                supabase.from('servicos').select('*').eq('barbearia_id', barbearia.id).eq('ativo', true),
                supabase.from('bloqueios_agenda').select('*')
                    .eq('barbearia_id', barbearia.id)
                    .gte('data', hojeISO),
                supabase.rpc('medias_barbeiros', { p_barbearia_id: barbearia.id }),
            ]);
            setBarbeiros(listaBarbeiros || []);
            setServicos(listaServicos || []);
            setBloqueios(listaBloqueios || []);
            setMedias(listaMedias || []);
            setBarbeiroId(listaBarbeiros?.[0]?.id || null);
            setServicoId(listaServicos?.[0]?.id || null);
        })();
    }, [barbearia]);

    useEffect(() => {
        if (!barbeiroId) return;
        (async () => {
            const dia = dataISO(dataSelecionada);
            const { data } = await supabase.rpc('horarios_ocupados', {
                p_barbeiro_id: barbeiroId,
                p_dia: dia,
            });
            const lista = (data || []).map(d =>
                new Date(d).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
            );
            setOcupados(lista);
            if (hora && lista.includes(hora)) setHora(null);
        })();
    }, [barbeiroId, dataSelecionada]);

    const bloqueioDoDia = (d) =>
        bloqueios.find(bl => bl.data === dataISO(d));

    const diaFechado = (d) => {
        if ((barbearia?.dias_fechados || []).includes(d.getDay())) return true;
        const bl = bloqueioDoDia(d);
        return bl?.tipo === 'fechado';
    };

    const horariosDoDia = () => {
        const bl = bloqueioDoDia(dataSelecionada);
        let lista = HORARIOS;
        if (bl?.tipo === 'horario_reduzido' && bl.hora_inicio && bl.hora_fim) {
            lista = lista.filter(h => h >= bl.hora_inicio && h < bl.hora_fim);
        }
        return lista.filter(h => !ocupados.includes(h));
    };

    const mediaDoBarbeiro = (id) => medias.find(m => m.barbeiro_id === id);

    const agendar = async () => {
        if (diaFechado(dataSelecionada)) {
            Alert.alert('Barbearia fechada', 'Escolha outro dia para agendar.');
            return;
        }
        if (!nome.trim()) {
            Alert.alert('Atenção', 'Informe seu nome.');
            return;
        }
        if (!telefone.trim() || telefone.trim().length < 10) {
            Alert.alert('Atenção', 'Informe seu telefone com DDD — é por ele que a barbearia confirma seu horário.');
            return;
        }
        if (!barbearia || !barbeiroId || !servicoId || !hora) {
            Alert.alert('Atenção', 'Escolha serviço, barbeiro, data e horário.');
            return;
        }
        const [h, m] = hora.split(':').map(Number);
        const dataHora = new Date(dataSelecionada);
        dataHora.setHours(h, m, 0, 0);
        if (dataHora < new Date()) {
            Alert.alert('Atenção', 'Esse horário já passou. Escolha outro.');
            return;
        }
        setAgendando(true);
        const { error } = await supabase.rpc('agendar_cliente', {
            p_barbearia_id: barbearia.id,
            p_barbeiro_id: barbeiroId,
            p_servico_id: servicoId,
            p_cliente_nome: nome.trim(),
            p_cliente_telefone: telefone.trim() || null,
            p_data_hora: dataHora.toISOString(),
        });
        setAgendando(false);
        if (error) {
            Alert.alert('Ops!', 'Esse horário acabou de ser agendado por outra pessoa. Escolha outro.');
            return;
        }
        const diaFmt = dataHora.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
        Alert.alert('Agendado! 💈', `Te esperamos dia ${diaFmt} às ${hora}.`);
        setOcupados(prev => [...prev, hora]);
        setHora(null);
    };

    const fmt = (n) => Number(n).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
    const dias = proximosDias(30);
    const fechadoSelecionado = diaFechado(dataSelecionada);
    const bloqueioSelecionado = bloqueioDoDia(dataSelecionada);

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
            enableOnAndroid
            extraScrollHeight={90}
            keyboardShouldPersistTaps="handled"
        >
            <TouchableOpacity onPress={() => navigation.goBack()} style={{ marginBottom: 12 }}>
                <Text style={{ color: '#D4AF37', fontWeight: 'bold' }}>← Voltar pras barbearias</Text>
            </TouchableOpacity>

            <Text style={styles.logo}>{barbearia?.nome || 'Barbearia'}</Text>
            <Text style={styles.sublogo}>
                {[barbearia?.endereco, barbearia?.cidade].filter(Boolean).join(' • ') || 'Agende seu corte'}
            </Text>

            <Text style={styles.label}>📅 Escolha a Data</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.barraDatas}>
                {dias.map((d, i) => {
                    const selecionado = d.getTime() === dataSelecionada.getTime();
                    const fechado = diaFechado(d);
                    return (
                        <TouchableOpacity
                            key={i}
                            disabled={fechado}
                            style={[
                                styles.diaCard,
                                selecionado && styles.chipAtivo,
                                fechado && styles.diaFechado,
                            ]}
                            onPress={() => { setDataSelecionada(d); setHora(null); }}
                        >
                            <Text style={[styles.diaSemana, selecionado && styles.chipTextoAtivo, fechado && styles.textoFechado]}>{DIAS_SEMANA[d.getDay()]}</Text>
                            <Text style={[styles.diaNumero, selecionado && styles.chipTextoAtivo, fechado && styles.textoFechado]}>{d.getDate()}</Text>
                            <Text style={[styles.diaMes, selecionado && styles.chipTextoAtivo, fechado && styles.textoFechado]}>
                                {fechado ? 'FECHADO' : MESES[d.getMonth()]}
                            </Text>
                        </TouchableOpacity>
                    );
                })}
            </ScrollView>

            <Text style={styles.label}>✂️ Serviços</Text>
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

            <Text style={styles.label}>Barbeiros</Text>
            {barbeiros.map(b => {
                const media = mediaDoBarbeiro(b.id);
                return (
                    <View
                        key={b.id}
                        style={[styles.barbeiroCard, barbeiroId === b.id && styles.barbeiroCardAtivo]}
                    >
                        <TouchableOpacity style={{ flex: 1 }} onPress={() => setBarbeiroId(b.id)}>
                            <Text style={[styles.barbeiroNome, barbeiroId === b.id && styles.chipTextoAtivo]}>
                                {b.nome}
                            </Text>
                            <Text style={[styles.barbeiroMedia, barbeiroId === b.id && styles.chipTextoAtivo]}>
                                {media
                                    ? `⭐ ${Number(media.media).toFixed(1).replace('.', ',')} (${media.quantidade} ${media.quantidade === 1 ? 'avaliação' : 'avaliações'})`
                                    : '⭐ Sem avaliações ainda'}
                            </Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                            style={styles.btnAvaliar}
                            onPress={() => navigation.navigate('Avaliacao')}
                        >
                            <Text style={styles.btnAvaliarTexto}>Avaliar</Text>
                        </TouchableOpacity>
                    </View>
                );
            })}

            <Text style={styles.label}>
                ⏰ Horários ({dataSelecionada.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })})
            </Text>
            {fechadoSelecionado ? (
                <Text style={styles.fechadoTexto}>
                    🚫 Barbearia fechada neste dia{bloqueioSelecionado?.motivo ? `: ${bloqueioSelecionado.motivo}` : ''}. Escolha outra data.
                </Text>
            ) : (
                <>
                    {bloqueioSelecionado?.tipo === 'horario_reduzido' && (
                        <Text style={styles.reduzidoTexto}>
                            🕐 Horário reduzido neste dia: {bloqueioSelecionado.hora_inicio} às {bloqueioSelecionado.hora_fim}
                            {bloqueioSelecionado.motivo ? ` • ${bloqueioSelecionado.motivo}` : ''}
                        </Text>
                    )}
                    <View style={styles.linhaWrap}>
                        {horariosDoDia().map(h => (
                            <TouchableOpacity
                                key={h}
                                style={[styles.chipHorario, hora === h && styles.chipAtivo]}
                                onPress={() => setHora(h)}
                            >
                                <Text style={[styles.chipTexto, hora === h && styles.chipTextoAtivo]}>{h}</Text>
                            </TouchableOpacity>
                        ))}
                    </View>
                </>
            )}

            <Text style={styles.label}>Seus dados</Text>
            <TextInput
                style={styles.input}
                placeholder="Seu nome"
                placeholderTextColor="#666"
                value={nome}
                onChangeText={setNome}
            />
            <TextInput
                style={styles.input}
                placeholder="Seu telefone com DDD"
                placeholderTextColor="#666"
                keyboardType="phone-pad"
                value={telefone}
                onChangeText={setTelefone}
            />

            <TouchableOpacity style={styles.btn} onPress={agendar} activeOpacity={0.8} disabled={agendando}>
                {agendando
                    ? <ActivityIndicator color="#000" />
                    : <Text style={styles.btnTexto}>Agendar meu corte</Text>}
            </TouchableOpacity>
        </KeyboardAwareScrollView>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#0F0F10' },
    centro: { alignItems: 'center', justifyContent: 'center' },
    scroll: { padding: 24, paddingTop: 50, paddingBottom: 60 },
    logo: { color: '#D4AF37', fontWeight: 'bold', fontSize: 24 },
    sublogo: { color: '#777', fontSize: 13, marginTop: 4, marginBottom: 8 },
    label: { color: '#BBB', fontSize: 13, fontWeight: '600', marginBottom: 8, marginTop: 18 },
    barraDatas: { marginBottom: 4 },
    diaCard: {
        width: 62, paddingVertical: 10, alignItems: 'center', borderRadius: 10,
        backgroundColor: '#1C1C1E', borderWidth: 1, borderColor: '#333', marginRight: 8,
    },
    diaFechado: { opacity: 0.45, borderColor: '#F44336' },
    textoFechado: { color: '#FF8A80' },
    diaSemana: { color: '#AAA', fontSize: 12, fontWeight: '600' },
    diaNumero: { color: '#FFF', fontSize: 20, fontWeight: 'bold', marginVertical: 2 },
    diaMes: { color: '#777', fontSize: 11, fontWeight: '600' },
    fechadoTexto: { color: '#FF8A80', fontSize: 15, fontWeight: '600' },
    reduzidoTexto: { color: '#FFD54F', fontSize: 14, fontWeight: '600', marginBottom: 10 },
    linhaWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    chipSolto: {
        paddingVertical: 10, paddingHorizontal: 14, alignItems: 'center', borderRadius: 8,
        backgroundColor: '#1C1C1E', borderWidth: 1, borderColor: '#333',
    },
    barbeiroCard: {
        flexDirection: 'row', alignItems: 'center', borderRadius: 10,
        backgroundColor: '#1C1C1E', borderWidth: 1, borderColor: '#333',
        padding: 14, marginBottom: 8,
    },
    barbeiroCardAtivo: { backgroundColor: '#D4AF37', borderColor: '#D4AF37' },
    barbeiroNome: { color: '#FFF', fontWeight: 'bold', fontSize: 16 },
    barbeiroMedia: { color: '#AAA', fontSize: 13, marginTop: 2 },
    btnAvaliar: {
        borderWidth: 1, borderColor: '#D4AF37', borderRadius: 8,
        paddingVertical: 8, paddingHorizontal: 12, backgroundColor: '#0F0F10',
    },
    btnAvaliarTexto: { color: '#D4AF37', fontWeight: 'bold', fontSize: 13 },
    chipHorario: {
        width: '31%', paddingVertical: 12, alignItems: 'center', borderRadius: 8,
        backgroundColor: '#1C1C1E', borderWidth: 1, borderColor: '#D4AF37',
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
        alignItems: 'center', marginTop: 14,
    },
    btnTexto: { color: '#000', fontWeight: 'bold', fontSize: 16 },
});