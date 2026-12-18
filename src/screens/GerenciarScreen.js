import React, { useState, useCallback } from 'react';
import {
    View, Text, TextInput, TouchableOpacity, StyleSheet,
    Alert, ActivityIndicator, RefreshControl,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import * as Location from 'expo-location';
import { supabase } from '../services/supabase';
import { KeyboardAwareScrollView } from 'react-native-keyboard-aware-scroll-view';

const DIAS_SEMANA = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

export default function GerenciarScreen() {
    const [barbearia, setBarbearia] = useState(null);
    const [barbeiros, setBarbeiros] = useState([]);
    const [servicos, setServicos] = useState([]);
    const [bloqueios, setBloqueios] = useState([]);
    const [carregando, setCarregando] = useState(true);
    const [endereco, setEndereco] = useState('');
    const [cidade, setCidade] = useState('');
    const [nomeBarbeiro, setNomeBarbeiro] = useState('');
    const [comissao, setComissao] = useState('');
    const [emailBarbeiro, setEmailBarbeiro] = useState('');
    const [nomeServico, setNomeServico] = useState('');
    const [precoServico, setPrecoServico] = useState('');
    const [dataBloqueio, setDataBloqueio] = useState('');
    const [motivoBloqueio, setMotivoBloqueio] = useState('');
    const [tipoBloqueio, setTipoBloqueio] = useState('fechado');
    const [horaInicio, setHoraInicio] = useState('');
    const [horaFim, setHoraFim] = useState('');

    const carregar = useCallback(async () => {
        setCarregando(true);
        const { data: barbearias } = await supabase
            .from('barbearias').select('*').limit(1);
        const b = barbearias?.[0];
        setBarbearia(b);
        setEndereco(b?.endereco || '');
        setCidade(b?.cidade || '');
        if (b) {
            const hojeISO = new Date().toISOString().slice(0, 10);
            const [{ data: listaBarbeiros }, { data: listaServicos }, { data: listaBloqueios }] = await Promise.all([
                supabase.from('barbeiros').select('*').eq('barbearia_id', b.id).order('nome'),
                supabase.from('servicos').select('*').eq('barbearia_id', b.id).order('nome'),
                supabase.from('bloqueios_agenda').select('*')
                    .eq('barbearia_id', b.id)
                    .gte('data', hojeISO)
                    .order('data'),
            ]);
            setBarbeiros(listaBarbeiros || []);
            setServicos(listaServicos || []);
            setBloqueios(listaBloqueios || []);
        }
        setCarregando(false);
    }, []);

    useFocusEffect(useCallback(() => { carregar(); }, [carregar]));

    const salvarEndereco = async () => {
        const { error } = await supabase.from('barbearias')
            .update({
                endereco: endereco.trim() || null,
                cidade: cidade.trim() || null,
            })
            .eq('id', barbearia.id);
        if (error) {
            Alert.alert('Erro', 'Não consegui salvar o endereço.');
            return;
        }
        Alert.alert('Pronto! 💈', 'Endereço salvo. Ele já aparece pros clientes.');
        carregar();
    };

    const salvarLocalizacao = async () => {
        const permissao = await Location.requestForegroundPermissionsAsync();
        if (permissao.status !== 'granted') {
            Alert.alert('Atenção', 'Permita o acesso à localização pra salvar o ponto da barbearia.');
            return;
        }
        const posicao = await Location.getCurrentPositionAsync({});
        const { error } = await supabase.from('barbearias')
            .update({
                latitude: posicao.coords.latitude,
                longitude: posicao.coords.longitude,
            })
            .eq('id', barbearia.id);
        if (error) {
            Alert.alert('Erro', 'Não consegui salvar a localização.');
            return;
        }
        Alert.alert('Pronto! 📍', 'Localização salva. Agora os clientes veem a distância até a barbearia.');
        carregar();
    };

    const adicionarBarbeiro = async () => {
        const c = parseFloat(comissao.replace(',', '.'));
        if (!nomeBarbeiro.trim()) {
            Alert.alert('Atenção', 'Informe o nome do barbeiro.');
            return;
        }
        if (!c || c < 0 || c > 100) {
            Alert.alert('Atenção', 'Comissão entre 0 e 100 (%).');
            return;
        }
        const { error } = await supabase.from('barbeiros').insert({
            barbearia_id: barbearia.id,
            nome: nomeBarbeiro.trim(),
            percentual_comissao: c,
            email: emailBarbeiro.trim().toLowerCase() || null,
        });
        if (error) {
            Alert.alert('Erro', 'Não consegui adicionar o barbeiro.');
            return;
        }
        setNomeBarbeiro('');
        setComissao('');
        setEmailBarbeiro('');
        carregar();
    };

    const adicionarServico = async () => {
        const p = parseFloat(precoServico.replace(',', '.'));
        if (!nomeServico.trim()) {
            Alert.alert('Atenção', 'Informe o nome do serviço.');
            return;
        }
        if (!p || p <= 0) {
            Alert.alert('Atenção', 'Informe o preço do serviço.');
            return;
        }
        const { error } = await supabase.from('servicos').insert({
            barbearia_id: barbearia.id,
            nome: nomeServico.trim(),
            preco: p,
        });
        if (error) {
            Alert.alert('Erro', 'Não consegui adicionar o serviço.');
            return;
        }
        setNomeServico('');
        setPrecoServico('');
        carregar();
    };

    const alternarAtivo = async (tabela, item) => {
        await supabase.from(tabela)
            .update({ ativo: !item.ativo }).eq('id', item.id);
        carregar();
    };

    const alternarDiaFechado = async (dia) => {
        const atuais = barbearia?.dias_fechados || [];
        const novos = atuais.includes(dia)
            ? atuais.filter(d => d !== dia)
            : [...atuais, dia].sort();

        const { error } = await supabase.from('barbearias')
            .update({ dias_fechados: novos })
            .eq('id', barbearia.id);

        if (error) {
            Alert.alert('Erro', 'Não consegui salvar os dias fechados.');
            return;
        }
        setBarbearia({ ...barbearia, dias_fechados: novos });
    };

    const converterData = (texto) => {
        const numeros = texto.replace(/\D/g, '');
        if (numeros.length !== 8) return null;
        const dia = Number(numeros.slice(0, 2));
        const mes = Number(numeros.slice(2, 4));
        const ano = Number(numeros.slice(4, 8));
        const data = new Date(ano, mes - 1, dia);
        if (
            data.getFullYear() !== ano ||
            data.getMonth() !== mes - 1 ||
            data.getDate() !== dia
        ) return null;
        return `${ano}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;
    };

    const adicionarBloqueio = async () => {
        const dataISO = converterData(dataBloqueio);
        if (!dataISO) {
            Alert.alert('Atenção', 'Informe a data no formato DD/MM/AAAA.');
            return;
        }
        if (tipoBloqueio === 'horario_reduzido' && (!horaInicio.trim() || !horaFim.trim())) {
            Alert.alert('Atenção', 'Informe o horário de início e fim, ex.: 09:00 e 14:00.');
            return;
        }

        const { error } = await supabase.from('bloqueios_agenda').upsert({
            barbearia_id: barbearia.id,
            data: dataISO,
            tipo: tipoBloqueio,
            hora_inicio: tipoBloqueio === 'horario_reduzido' ? horaInicio.trim() : null,
            hora_fim: tipoBloqueio === 'horario_reduzido' ? horaFim.trim() : null,
            motivo: motivoBloqueio.trim() || null,
        }, { onConflict: 'barbearia_id,data' });

        if (error) {
            Alert.alert('Erro', 'Não consegui bloquear essa data.');
            return;
        }
        setDataBloqueio('');
        setMotivoBloqueio('');
        setHoraInicio('');
        setHoraFim('');
        carregar();
    };

    const removerBloqueio = async (bloqueio) => {
        await supabase.from('bloqueios_agenda').delete().eq('id', bloqueio.id);
        carregar();
    };

    const formatarData = (iso) =>
        new Date(iso + 'T00:00:00').toLocaleDateString('pt-BR');

    const formatarEntradaData = (texto) => {
        const numeros = texto.replace(/\D/g, '').slice(0, 8);
        return numeros
            .replace(/(\d{2})(\d)/, '$1/$2')
            .replace(/(\d{2}\/\d{2})(\d)/, '$1/$2');
    };

    const fmt = (n) => Number(n).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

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
            <Text style={styles.title}>Gerenciar</Text>

            <Text style={styles.label}>📍 Endereço da barbearia</Text>
            <Text style={styles.itemDetalhe}>
                É o que o cliente vê na lista de barbearias. A localização serve pra mostrar a distância até ele.
            </Text>
            <TextInput
                style={[styles.input, { marginTop: 10 }]}
                placeholder="Endereço (ex.: Rua das Flores, 123 - Eldorado)"
                placeholderTextColor="#666"
                value={endereco}
                onChangeText={setEndereco}
            />
            <TextInput
                style={styles.input}
                placeholder="Cidade (ex.: Contagem - MG)"
                placeholderTextColor="#666"
                value={cidade}
                onChangeText={setCidade}
            />
            <TouchableOpacity style={styles.btn} onPress={salvarEndereco} activeOpacity={0.8}>
                <Text style={styles.btnTexto}>Salvar endereço</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.btnLocalizacao} onPress={salvarLocalizacao} activeOpacity={0.8}>
                <Text style={styles.btnLocalizacaoTexto}>
                    📍 {barbearia?.latitude ? 'Atualizar localização da barbearia' : 'Salvar localização da barbearia'}
                </Text>
            </TouchableOpacity>

            <Text style={styles.label}>✂️ Barbeiros</Text>
            {barbeiros.map(b => (
                <View key={b.id} style={[styles.item, !b.ativo && styles.itemInativo]}>
                    <View style={{ flex: 1 }}>
                        <Text style={styles.itemNome}>{b.nome}</Text>
                        <Text style={styles.itemDetalhe}>
                            Comissão {b.percentual_comissao}%{!b.ativo ? ' • desativado' : ''}
                            {b.email ? `\n${b.email}` : ''}
                            {b.email ? (b.user_id ? ' • login vinculado ✅' : ' • aguardando primeiro login') : ''}
                        </Text>
                    </View>
                    <TouchableOpacity
                        style={b.ativo ? styles.btnDesativar : styles.btnAtivar}
                        onPress={() => alternarAtivo('barbeiros', b)}
                    >
                        <Text style={b.ativo ? styles.btnDesativarTexto : styles.btnAtivarTexto}>
                            {b.ativo ? 'Desativar' : 'Ativar'}
                        </Text>
                    </TouchableOpacity>
                </View>
            ))}

            <View style={styles.linha}>
                <TextInput
                    style={[styles.input, { flex: 2 }]}
                    placeholder="Nome do barbeiro"
                    placeholderTextColor="#666"
                    value={nomeBarbeiro}
                    onChangeText={setNomeBarbeiro}
                />
                <TextInput
                    style={[styles.input, { flex: 1 }]}
                    placeholder="Comissão %"
                    placeholderTextColor="#666"
                    keyboardType="decimal-pad"
                    value={comissao}
                    onChangeText={setComissao}
                />
            </View>
            <TextInput
                style={styles.input}
                placeholder="E-mail do barbeiro (login dele no app)"
                placeholderTextColor="#666"
                keyboardType="email-address"
                autoCapitalize="none"
                value={emailBarbeiro}
                onChangeText={setEmailBarbeiro}
            />
            <TouchableOpacity style={styles.btn} onPress={adicionarBarbeiro} activeOpacity={0.8}>
                <Text style={styles.btnTexto}>Adicionar barbeiro</Text>
            </TouchableOpacity>

            <Text style={styles.label}>💈 Serviços</Text>
            {servicos.map(s => (
                <View key={s.id} style={[styles.item, !s.ativo && styles.itemInativo]}>
                    <View style={{ flex: 1 }}>
                        <Text style={styles.itemNome}>{s.nome}</Text>
                        <Text style={styles.itemDetalhe}>
                            {fmt(s.preco)}{!s.ativo ? ' • desativado' : ''}
                        </Text>
                    </View>
                    <TouchableOpacity
                        style={s.ativo ? styles.btnDesativar : styles.btnAtivar}
                        onPress={() => alternarAtivo('servicos', s)}
                    >
                        <Text style={s.ativo ? styles.btnDesativarTexto : styles.btnAtivarTexto}>
                            {s.ativo ? 'Desativar' : 'Ativar'}
                        </Text>
                    </TouchableOpacity>
                </View>
            ))}

            <View style={styles.linha}>
                <TextInput
                    style={[styles.input, { flex: 2 }]}
                    placeholder="Nome do serviço"
                    placeholderTextColor="#666"
                    value={nomeServico}
                    onChangeText={setNomeServico}
                />
                <TextInput
                    style={[styles.input, { flex: 1 }]}
                    placeholder="Preço"
                    placeholderTextColor="#666"
                    keyboardType="decimal-pad"
                    value={precoServico}
                    onChangeText={setPrecoServico}
                />
            </View>
            <TouchableOpacity style={styles.btn} onPress={adicionarServico} activeOpacity={0.8}>
                <Text style={styles.btnTexto}>Adicionar serviço</Text>
            </TouchableOpacity>

            <Text style={styles.label}>📅 Dias fechados na semana</Text>
            <Text style={styles.itemDetalhe}>
                Toque nos dias em que a barbearia não abre. O cliente não consegue agendar nesses dias.
            </Text>
            <View style={styles.linhaWrap}>
                {DIAS_SEMANA.map((nome, dia) => {
                    const fechado = (barbearia?.dias_fechados || []).includes(dia);
                    return (
                        <TouchableOpacity
                            key={nome}
                            style={[styles.chipSolto, fechado && styles.chipFechado]}
                            onPress={() => alternarDiaFechado(dia)}
                        >
                            <Text style={[styles.chipTexto, fechado && styles.chipFechadoTexto]}>
                                {nome}{fechado ? ' ✕' : ''}
                            </Text>
                        </TouchableOpacity>
                    );
                })}
            </View>

            <Text style={styles.label}>🚫 Feriados e datas bloqueadas</Text>
            {bloqueios.length === 0 ? (
                <Text style={styles.itemDetalhe}>Nenhuma data bloqueada.</Text>
            ) : bloqueios.map(bl => (
                <View key={bl.id} style={styles.item}>
                    <View style={{ flex: 1 }}>
                        <Text style={styles.itemNome}>{formatarData(bl.data)}</Text>
                        <Text style={styles.itemDetalhe}>
                            {bl.tipo === 'fechado'
                                ? 'Fechado o dia todo'
                                : `Feriado: abre das ${bl.hora_inicio} às ${bl.hora_fim}`}
                            {bl.motivo ? ` • ${bl.motivo}` : ''}
                        </Text>
                    </View>
                    <TouchableOpacity
                        style={styles.btnDesativar}
                        onPress={() => removerBloqueio(bl)}
                    >
                        <Text style={styles.btnDesativarTexto}>Remover</Text>
                    </TouchableOpacity>
                </View>
            ))}

            <View style={styles.linha}>
                <TouchableOpacity
                    style={[styles.chip, tipoBloqueio === 'fechado' && styles.chipAtivo]}
                    onPress={() => setTipoBloqueio('fechado')}
                >
                    <Text style={[styles.chipTexto, tipoBloqueio === 'fechado' && styles.chipTextoAtivo]}>
                        Fechado
                    </Text>
                </TouchableOpacity>
                <TouchableOpacity
                    style={[styles.chip, tipoBloqueio === 'horario_reduzido' && styles.chipAtivo]}
                    onPress={() => setTipoBloqueio('horario_reduzido')}
                >
                    <Text style={[styles.chipTexto, tipoBloqueio === 'horario_reduzido' && styles.chipTextoAtivo]}>
                        Feriado
                    </Text>
                </TouchableOpacity>
            </View>

            <View style={styles.linha}>
                <TextInput
                    style={[styles.input, { flex: 1 }]}
                    placeholder="Data (DD/MM/AAAA)"
                    placeholderTextColor="#666"
                    keyboardType="numeric"
                    maxLength={10}
                    value={dataBloqueio}
                    onChangeText={(t) => setDataBloqueio(formatarEntradaData(t))}
                />
                <TextInput
                    style={[styles.input, { flex: 1 }]}
                    placeholder="Motivo (ex.: Carnaval)"
                    placeholderTextColor="#666"
                    value={motivoBloqueio}
                    onChangeText={setMotivoBloqueio}
                />
            </View>

            {tipoBloqueio === 'horario_reduzido' && (
                <View style={styles.linha}>
                    <TextInput
                        style={[styles.input, { flex: 1 }]}
                        placeholder="Abre às (ex.: 09:00)"
                        placeholderTextColor="#666"
                        value={horaInicio}
                        onChangeText={setHoraInicio}
                    />
                    <TextInput
                        style={[styles.input, { flex: 1 }]}
                        placeholder="Fecha às (ex.: 12:00)"
                        placeholderTextColor="#666"
                        value={horaFim}
                        onChangeText={setHoraFim}
                    />
                </View>
            )}

            <TouchableOpacity style={styles.btn} onPress={adicionarBloqueio} activeOpacity={0.8}>
                <Text style={styles.btnTexto}>Bloquear data</Text>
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
    linha: { flexDirection: 'row', gap: 8, marginTop: 10 },
    linhaWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
    input: {
        backgroundColor: '#1C1C1E', color: '#FFF', padding: 14, borderRadius: 10,
        borderWidth: 1, borderColor: '#333', fontSize: 16, marginBottom: 10,
    },
    btn: {
        backgroundColor: '#D4AF37', padding: 16, borderRadius: 10,
        alignItems: 'center', marginTop: 6,
    },
    btnTexto: { color: '#000', fontWeight: 'bold', fontSize: 16 },
    btnLocalizacao: {
        borderWidth: 1, borderColor: '#D4AF37', padding: 14, borderRadius: 10,
        alignItems: 'center', marginTop: 10,
    },
    btnLocalizacaoTexto: { color: '#D4AF37', fontWeight: 'bold', fontSize: 15 },
    item: {
        flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
        backgroundColor: '#161618', borderRadius: 10, padding: 14, marginBottom: 8,
        borderWidth: 1, borderColor: '#2A2A2A',
    },
    itemInativo: { opacity: 0.45 },
    itemNome: { color: '#FFF', fontWeight: 'bold', fontSize: 15 },
    itemDetalhe: { color: '#777', fontSize: 12, marginTop: 2 },
    btnDesativar: { borderWidth: 1, borderColor: '#F44336', paddingVertical: 8, paddingHorizontal: 12, borderRadius: 8 },
    btnDesativarTexto: { color: '#F44336', fontWeight: 'bold', fontSize: 13 },
    btnAtivar: { backgroundColor: '#4CAF50', paddingVertical: 8, paddingHorizontal: 12, borderRadius: 8 },
    btnAtivarTexto: { color: '#FFF', fontWeight: 'bold', fontSize: 13 },
    chip: {
        flex: 1, paddingVertical: 10, alignItems: 'center', borderRadius: 8,
        backgroundColor: '#1C1C1E', borderWidth: 1, borderColor: '#333',
    },
    chipSolto: {
        paddingVertical: 10, paddingHorizontal: 14, alignItems: 'center', borderRadius: 8,
        backgroundColor: '#1C1C1E', borderWidth: 1, borderColor: '#333',
    },
    chipAtivo: { backgroundColor: '#D4AF37', borderColor: '#D4AF37' },
    chipTexto: { color: '#AAA', fontWeight: '600' },
    chipTextoAtivo: { color: '#000', fontWeight: 'bold' },
    chipFechado: { backgroundColor: '#4A1F1F', borderColor: '#F44336' },
    chipFechadoTexto: { color: '#FF8A80' },
});