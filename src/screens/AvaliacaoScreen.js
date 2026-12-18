import React, { useState } from 'react';
import {
    View, Text, TextInput, TouchableOpacity, StyleSheet,
    Alert, ActivityIndicator,
} from 'react-native';
import { supabase } from '../services/supabase';
import { KeyboardAwareScrollView } from 'react-native-keyboard-aware-scroll-view';

export default function AvaliacaoScreen({ navigation }) {
    const [telefone, setTelefone] = useState('');
    const [avaliaveis, setAvaliaveis] = useState([]);
    const [buscou, setBuscou] = useState(false);
    const [selecionado, setSelecionado] = useState(null);
    const [nota, setNota] = useState(0);
    const [comentario, setComentario] = useState('');
    const [carregando, setCarregando] = useState(false);

    const buscar = async () => {
        if (telefone.replace(/\D/g, '').length < 10) {
            Alert.alert('Atenção', 'Informe seu telefone com DDD, o mesmo do agendamento.');
            return;
        }
        setCarregando(true);
        const { data, error } = await supabase.rpc('listar_avaliaveis', {
            p_telefone: telefone,
        });
        setCarregando(false);
        if (error) {
            Alert.alert('Erro', 'Não consegui buscar seus atendimentos.');
            return;
        }
        setAvaliaveis(data || []);
        setBuscou(true);
        setSelecionado(null);
        setNota(0);
    };

    const enviar = async () => {
        if (!selecionado) {
            Alert.alert('Atenção', 'Escolha o atendimento que quer avaliar.');
            return;
        }
        if (nota < 1) {
            Alert.alert('Atenção', 'Toque nas estrelas pra dar sua nota.');
            return;
        }
        setCarregando(true);
        const { error } = await supabase.rpc('avaliar_atendimento', {
            p_agendamento_id: selecionado.agendamento_id,
            p_telefone: telefone,
            p_nota: nota,
            p_comentario: comentario,
        });
        setCarregando(false);
        if (error) {
            Alert.alert('Ops!', 'Não consegui registrar. Esse atendimento já pode ter sido avaliado.');
            return;
        }
        Alert.alert('Obrigado! ⭐', 'Sua avaliação foi registrada.');
        setAvaliaveis(prev => prev.filter(a => a.agendamento_id !== selecionado.agendamento_id));
        setSelecionado(null);
        setNota(0);
        setComentario('');
    };

    const formatarData = (valor) => new Date(valor).toLocaleString('pt-BR', {
        day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit',
    });

    return (
        <KeyboardAwareScrollView
            style={styles.container}
            contentContainerStyle={styles.scroll}
            enableOnAndroid
            extraScrollHeight={90}
            keyboardShouldPersistTaps="handled"
        >
            <Text style={styles.title}>Avaliar atendimento ⭐</Text>
            <Text style={styles.subtitle}>
                Digite o telefone que você usou no agendamento.
            </Text>

            <TextInput
                style={styles.input}
                placeholder="Seu telefone com DDD"
                placeholderTextColor="#777"
                keyboardType="phone-pad"
                value={telefone}
                onChangeText={setTelefone}
            />

            <TouchableOpacity style={styles.btn} onPress={buscar} activeOpacity={0.8}>
                <Text style={styles.btnTexto}>Buscar meus atendimentos</Text>
            </TouchableOpacity>

            {carregando && <ActivityIndicator color="#D4AF37" style={{ marginTop: 16 }} />}

            {buscou && avaliaveis.length === 0 && (
                <Text style={styles.vazio}>
                    Nenhum atendimento concluído aguardando avaliação nesse telefone.
                </Text>
            )}

            {avaliaveis.map(a => (
                <TouchableOpacity
                    key={a.agendamento_id}
                    style={[
                        styles.item,
                        selecionado?.agendamento_id === a.agendamento_id && styles.itemSelecionado,
                    ]}
                    onPress={() => setSelecionado(a)}
                    activeOpacity={0.8}
                >
                    <Text style={styles.itemNome}>{a.servico_nome} com {a.barbeiro_nome}</Text>
                    <Text style={styles.itemDetalhe}>{a.barbearia_nome} • {formatarData(a.data_hora)}</Text>
                </TouchableOpacity>
            ))}

            {selecionado && (
                <View style={styles.form}>
                    <Text style={styles.formTitulo}>Sua nota pro {selecionado.barbeiro_nome}</Text>
                    <View style={styles.estrelas}>
                        {[1, 2, 3, 4, 5].map(n => (
                            <TouchableOpacity key={n} onPress={() => setNota(n)}>
                                <Text style={styles.estrela}>{n <= nota ? '⭐' : '☆'}</Text>
                            </TouchableOpacity>
                        ))}
                    </View>

                    <TextInput
                        style={styles.input}
                        placeholder="Comentário (opcional)"
                        placeholderTextColor="#777"
                        value={comentario}
                        onChangeText={setComentario}
                    />

                    <TouchableOpacity style={styles.btn} onPress={enviar} activeOpacity={0.8}>
                        <Text style={styles.btnTexto}>Enviar avaliação</Text>
                    </TouchableOpacity>
                </View>
            )}

            <TouchableOpacity style={styles.btnVoltar} onPress={() => navigation.goBack()}>
                <Text style={styles.btnVoltarTexto}>Voltar</Text>
            </TouchableOpacity>
        </KeyboardAwareScrollView>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#0F0F10' },
    scroll: { padding: 24, paddingTop: 40, paddingBottom: 60 },
    title: { fontSize: 26, fontWeight: 'bold', color: '#FFF' },
    subtitle: { color: '#777', fontSize: 13, marginTop: 4, marginBottom: 16 },
    input: {
        backgroundColor: '#161618', color: '#FFF', borderRadius: 10,
        padding: 14, marginBottom: 12, borderWidth: 1, borderColor: '#2A2A2A',
    },
    btn: {
        backgroundColor: '#D4AF37', padding: 16, borderRadius: 10,
        alignItems: 'center', marginTop: 4, marginBottom: 16,
    },
    btnTexto: { color: '#000', fontWeight: 'bold', fontSize: 16 },
    vazio: { color: '#777', fontSize: 14, marginTop: 8 },
    item: {
        backgroundColor: '#161618', borderRadius: 10, padding: 14, marginBottom: 8,
        borderWidth: 1, borderColor: '#2A2A2A',
    },
    itemSelecionado: { borderColor: '#D4AF37' },
    itemNome: { color: '#FFF', fontWeight: 'bold', fontSize: 15 },
    itemDetalhe: { color: '#777', fontSize: 12, marginTop: 2 },
    form: { marginTop: 12 },
    formTitulo: { color: '#FFF', fontWeight: 'bold', fontSize: 16, marginBottom: 8 },
    estrelas: { flexDirection: 'row', gap: 8, marginBottom: 16 },
    estrela: { fontSize: 36, color: '#D4AF37' },
    btnVoltar: { alignItems: 'center', marginTop: 8, padding: 12 },
    btnVoltarTexto: { color: '#D4AF37', fontWeight: 'bold', fontSize: 15 },
});