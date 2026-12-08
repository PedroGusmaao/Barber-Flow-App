import React, { useState, useMemo } from 'react';
import {
    View,
    Text,
    TouchableOpacity,
    StyleSheet,
    ScrollView,
    Alert,
    Modal,
    TextInput,
    TouchableWithoutFeedback,
    Keyboard
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useBarber } from '../context/BarberContext';

export default function ClientScreen({ navigation }) {
    const {
        barbearias,
        agendamentos,
        realizarAgendamento,
        entrarNaFila
    } = useBarber();

    // Barbearia ativa (começa na 1ª da lista)
    const [barbeariaIdAtiva, setBarbeariaIdAtiva] = useState(null);

    const barbeariaAtual = useMemo(() => {
        if (barbeariaIdAtiva) {
            return barbearias.find(b => b.id === barbeariaIdAtiva) || barbearias[0];
        }
        return barbearias[0];
    }, [barbearias, barbeariaIdAtiva]);

    // CALENDÁRIO COMPLETO DO MÊS
    const diasDoMes = useMemo(() => {
        const hoje = new Date();
        const ano = hoje.getFullYear();
        const mes = hoje.getMonth();
        const ultimoDia = new Date(ano, mes + 1, 0).getDate();
        const dias = [];
        const diasSemana = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

        for (let dia = hoje.getDate(); dia <= ultimoDia; dia++) {
            const dataObj = new Date(ano, mes, dia);
            const diaFormatado = String(dia).padStart(2, '0');
            const mesFormatado = String(mes + 1).padStart(2, '0');

            dias.push({
                id: `${ano}-${mesFormatado}-${diaFormatado}`,
                dataTexto: `${diaFormatado}/${mesFormatado}`,
                diaNumero: diaFormatado,
                diaSemana: diasSemana[dataObj.getDay()],
                nomeMes: dataObj.toLocaleString('pt-BR', { month: 'short' }).replace('.', '').toUpperCase()
            });
        }

        return dias;
    }, []);

    const [dataSelecionada, setDataSelecionada] = useState(diasDoMes[0]?.dataTexto || 'Hoje');
    const [servicoSelecionado, setServicoSelecionado] = useState(null);
    const [horarioSelecionado, setHorarioSelecionado] = useState(null);

    // Estados dos Modais
    const [modalConfirmar, setModalConfirmar] = useState(false);
    const [modalFilaVisivel, setModalFilaVisivel] = useState(false);
    const [horarioFila, setHorarioFila] = useState(null);

    const [nomeCliente, setNomeCliente] = useState('');
    const [telCliente, setTelCliente] = useState('');

    const horariosDisponiveis = [
        '09:00', '10:00', '11:00', '13:00',
        '14:00', '15:00', '16:00', '17:00', '18:00', '19:00'
    ];

    // Horários ocupados da barbearia selecionada para o dia selecionado
    const agendamentosDestaData = agendamentos.filter(
        ag => ag.barbeariaId === barbeariaAtual?.id && ag.data === dataSelecionada
    );

    const horariosOcupados = agendamentosDestaData.map(ag => ag.horario);

    const handleToqueHorario = (hora) => {
        if (horariosOcupados.includes(hora)) {
            setHorarioFila(hora);
            setModalFilaVisivel(true);
        } else {
            setHorarioSelecionado(hora);
        }
    };

    const handleAgendar = () => {
        if (!servicoSelecionado) {
            Alert.alert("Atenção", "Por favor, selecione um serviço!");
            return;
        }
        if (!horarioSelecionado) {
            Alert.alert("Atenção", "Por favor, selecione um horário!");
            return;
        }
        setModalConfirmar(true);
    };

    const handleConfirmarAgendamento = () => {
        if (!nomeCliente.trim() || !telCliente.trim()) {
            Alert.alert("Atenção", "Preencha seu nome e telefone!");
            return;
        }

        realizarAgendamento({
            barbeariaId: barbeariaAtual.id,
            cliente: nomeCliente,
            nome: nomeCliente,
            telefone: telCliente,
            whatsapp: telCliente,
            data: dataSelecionada,
            horario: horarioSelecionado,
            servico: servicoSelecionado.nome,
            preco: servicoSelecionado.preco
        });

        Alert.alert(
            "Agendamento Confirmado! 💈",
            `Tudo pronto, ${nomeCliente}!\nBarbearia: ${barbeariaAtual?.nome}\nHorário: ${horarioSelecionado} (${dataSelecionada})\nServiço: ${servicoSelecionado.nome}`
        );

        setModalConfirmar(false);
        setHorarioSelecionado(null);
        setNomeCliente('');
        setTelCliente('');
    };

    const handleConfirmarFila = () => {
        if (!nomeCliente.trim() || !telCliente.trim()) {
            Alert.alert("Atenção", "Preencha seu nome e telefone!");
            return;
        }

        entrarNaFila({
            barbeariaId: barbeariaAtual.id,
            cliente: nomeCliente,
            nome: nomeCliente,
            telefone: telCliente,
            whatsapp: telCliente,
            data: dataSelecionada,
            horario: horarioFila,
            servico: servicoSelecionado?.nome || 'Corte'
        });

        Alert.alert(
            "Você está na fila! ⏳",
            `Se houver cancelamento para o horário das ${horarioFila} (${dataSelecionada}), a equipe da ${barbeariaAtual?.nome} entrará em contato via WhatsApp!`
        );

        setModalFilaVisivel(false);
        setHorarioFila(null);
        setNomeCliente('');
        setTelCliente('');
    };

    if (barbearias.length === 0) {
        return (
            <SafeAreaView style={styles.containerVazio}>
                <Text style={styles.iconeVazio}>💈</Text>
                <Text style={styles.tituloVazio}>BarberFlow</Text>
                <Text style={styles.descVazio}>Nenhuma barbearia cadastrada no momento.</Text>
                <TouchableOpacity
                    style={styles.btnAcessarBarbeiro}
                    onPress={() => navigation.navigate('LoginOwner')}
                >
                    <Text style={styles.btnTextBarbeiro}>Acessar Área do Barbeiro</Text>
                </TouchableOpacity>
            </SafeAreaView>
        );
    }

    return (
        <SafeAreaView style={styles.container}>
            <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={{ paddingBottom: 60 }}
            >
                {/* TOPO COM LOGO E BOTÃO BARBEIRO */}
                <View style={styles.header}>
                    <View>
                        <Text style={styles.marcaApp}>BARBERFLOW</Text>
                        <Text style={styles.subMarca}>Escolha a barbearia e agende seu corte</Text>
                    </View>
                    <TouchableOpacity
                        style={styles.btnBarbeiroIcone}
                        onPress={() => navigation.navigate('LoginOwner')}
                    >
                        <Text style={styles.btnBarbeiroIconeTexto}>⚙️ Sou Barbeiro</Text>
                    </TouchableOpacity>
                </View>

                {/* LISTA HORIZONTAL DE TODAS AS BARBEARIAS CADASTRADAS */}
                <Text style={styles.secaoTitulo}>💈 Barbearias Disponíveis</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.scrollBarbearias}>
                    {barbearias.map((b) => {
                        const isSelected = barbeariaAtual?.id === b.id;
                        return (
                            <TouchableOpacity
                                key={b.id}
                                style={[styles.cardBarbearia, isSelected && styles.cardBarbeariaSelecionada]}
                                onPress={() => {
                                    setBarbeariaIdAtiva(b.id);
                                    setServicoSelecionado(null);
                                    setHorarioSelecionado(null);
                                }}
                            >
                                <Text style={[styles.nomeBarbeariaCard, isSelected && styles.textoCardSelecionado]}>
                                    💈 {b.nome}
                                </Text>
                                <Text style={[styles.enderecoBarbeariaCard, isSelected && styles.textoEnderecoSelecionado]}>
                                    {b.endereco || 'Endereço não informado'}
                                </Text>
                            </TouchableOpacity>
                        );
                    })}
                </ScrollView>

                {/* 1. SELEÇÃO DE DATAS */}
                <Text style={styles.secaoTitulo}>📅 Escolha a Data</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.scrollDatas}>
                    {diasDoMes.map((d) => {
                        const isSelected = dataSelecionada === d.dataTexto;
                        return (
                            <TouchableOpacity
                                key={d.id}
                                style={[styles.cardDia, isSelected && styles.cardDiaSelecionado]}
                                onPress={() => {
                                    setDataSelecionada(d.dataTexto);
                                    setHorarioSelecionado(null);
                                }}
                            >
                                <Text style={[styles.diaSemana, isSelected && styles.textoDiaSelecionado]}>
                                    {d.diaSemana}
                                </Text>
                                <Text style={[styles.diaNumero, isSelected && styles.textoDiaSelecionado]}>
                                    {d.diaNumero}
                                </Text>
                                <Text style={[styles.diaMes, isSelected && styles.textoDiaSelecionado]}>
                                    {d.nomeMes}
                                </Text>
                            </TouchableOpacity>
                        );
                    })}
                </ScrollView>

                {/* 2. SERVIÇOS DA BARBEARIA SELECIONADA */}
                <Text style={styles.secaoTitulo}>✂️ Serviços: {barbeariaAtual?.nome}</Text>
                <View style={styles.listaServicos}>
                    {(barbeariaAtual?.servicos || []).map((serv) => {
                        const isSelected = servicoSelecionado?.id === serv.id;
                        return (
                            <TouchableOpacity
                                key={serv.id}
                                style={[styles.cardServico, isSelected && styles.cardServicoSelecionado]}
                                onPress={() => setServicoSelecionado(serv)}
                            >
                                <View>
                                    <Text style={[styles.nomeServico, isSelected && styles.textoDourado]}>
                                        {serv.nome}
                                    </Text>
                                    <Text style={styles.duracaoServico}>Duração: {serv.duracao || '30 min'}</Text>
                                </View>
                                <Text style={[styles.precoServico, isSelected && styles.textoDourado]}>
                                    {serv.preco}
                                </Text>
                            </TouchableOpacity>
                        );
                    })}
                </View>

                {/* 3. HORÁRIOS E LEGENDA */}
                <Text style={styles.secaoTitulo}>⏰ Horários ({dataSelecionada})</Text>

                <View style={styles.legendaContainer}>
                    <View style={styles.itemLegenda}>
                        <View style={[styles.pontoLegenda, { backgroundColor: '#D4AF37' }]} />
                        <Text style={styles.textoLegenda}>Livre</Text>
                    </View>
                    <View style={styles.itemLegenda}>
                        <View style={[styles.pontoLegenda, { backgroundColor: '#2E7D32' }]} />
                        <Text style={styles.textoLegenda}>Selecionado</Text>
                    </View>
                    <View style={styles.itemLegenda}>
                        <View style={[styles.pontoLegenda, { backgroundColor: '#842029' }]} />
                        <Text style={styles.textoLegenda}>Ocupado (Fila ⏳)</Text>
                    </View>
                </View>

                <View style={styles.gridHorarios}>
                    {horariosDisponiveis.map((hora) => {
                        const ocupado = horariosOcupados.includes(hora);
                        const selecionado = horarioSelecionado === hora;

                        return (
                            <TouchableOpacity
                                key={hora}
                                style={[
                                    styles.btnHorario,
                                    ocupado && styles.btnHorarioOcupado,
                                    selecionado && styles.btnHorarioSelecionado,
                                ]}
                                onPress={() => handleToqueHorario(hora)}
                            >
                                <Text
                                    style={[
                                        styles.textoHorario,
                                        ocupado && styles.textoHorarioOcupado,
                                        selecionado && styles.textoHorarioSelecionado,
                                    ]}
                                >
                                    {ocupado ? `${hora} ⏳` : hora}
                                </Text>
                            </TouchableOpacity>
                        );
                    })}
                </View>

                {/* BOTÃO FINALIZAR */}
                <TouchableOpacity
                    style={[styles.btnFinalizar, (!servicoSelecionado || !horarioSelecionado) && styles.btnDesabilitado]}
                    onPress={handleAgendar}
                    disabled={!servicoSelecionado || !horarioSelecionado}
                >
                    <Text style={styles.btnFinalizarTexto}>
                        {servicoSelecionado && horarioSelecionado
                            ? `Confirmar: ${horarioSelecionado} (${servicoSelecionado.preco})`
                            : 'Selecione Serviço e Horário'}
                    </Text>
                </TouchableOpacity>
            </ScrollView>

            {/* MODAL 1: CONFIRMAR AGENDAMENTO */}
            <Modal visible={modalConfirmar} transparent animationType="slide">
                <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
                    <View style={styles.modalOverlay}>
                        <View style={styles.modalContent}>
                            <Text style={styles.modalTitulo}>Confirmar Agendamento</Text>
                            <Text style={styles.modalResumo}>
                                {barbeariaAtual?.nome} • {servicoSelecionado?.nome}
                            </Text>
                            <Text style={{ color: '#D4AF37', marginBottom: 12 }}>
                                {dataSelecionada} às {horarioSelecionado}
                            </Text>

                            <Text style={styles.modalLabel}>Seu Nome Completo:</Text>
                            <TextInput
                                style={styles.modalInput}
                                placeholder="Ex: Pedro Gusmão"
                                placeholderTextColor="#666"
                                value={nomeCliente}
                                onChangeText={setNomeCliente}
                            />

                            <Text style={styles.modalLabel}>Seu WhatsApp / Telefone:</Text>
                            <TextInput
                                style={styles.modalInput}
                                placeholder="(11) 99999-9999"
                                placeholderTextColor="#666"
                                keyboardType="phone-pad"
                                value={telCliente}
                                onChangeText={setTelCliente}
                            />

                            <View style={styles.modalBotoes}>
                                <TouchableOpacity
                                    style={styles.btnModalCancelar}
                                    onPress={() => setModalConfirmar(false)}
                                >
                                    <Text style={styles.btnModalCancelarTexto}>Voltar</Text>
                                </TouchableOpacity>
                                <TouchableOpacity
                                    style={styles.btnModalConfirmar}
                                    onPress={handleConfirmarAgendamento}
                                >
                                    <Text style={styles.btnModalConfirmarTexto}>Confirmar</Text>
                                </TouchableOpacity>
                            </View>
                        </View>
                    </View>
                </TouchableWithoutFeedback>
            </Modal>

            {/* MODAL 2: ENTRAR NA FILA DE ESPERA */}
            <Modal visible={modalFilaVisivel} transparent animationType="slide">
                <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
                    <View style={styles.modalOverlay}>
                        <View style={styles.modalContent}>
                            <Text style={styles.modalTitulo}>Horário Ocupado ⏳</Text>
                            <Text style={styles.modalResumo}>
                                O horário das <Text style={{ color: '#D4AF37' }}>{horarioFila}</Text> do dia <Text style={{ color: '#D4AF37' }}>{dataSelecionada}</Text> na <Text style={{ color: '#FFF' }}>{barbeariaAtual?.nome}</Text> já está preenchido.
                            </Text>
                            <Text style={styles.modalSubResumo}>
                                Deixe seu contato para entrar na fila. Se vagar, o barbeiro te chama direto pelo WhatsApp!
                            </Text>

                            <Text style={styles.modalLabel}>Seu Nome:</Text>
                            <TextInput
                                style={styles.modalInput}
                                placeholder="Ex: Carlos Silva"
                                placeholderTextColor="#666"
                                value={nomeCliente}
                                onChangeText={setNomeCliente}
                            />

                            <Text style={styles.modalLabel}>Seu WhatsApp:</Text>
                            <TextInput
                                style={styles.modalInput}
                                placeholder="(11) 99999-9999"
                                placeholderTextColor="#666"
                                keyboardType="phone-pad"
                                value={telCliente}
                                onChangeText={setTelCliente}
                            />

                            <View style={styles.modalBotoes}>
                                <TouchableOpacity
                                    style={styles.btnModalCancelar}
                                    onPress={() => setModalFilaVisivel(false)}
                                >
                                    <Text style={styles.btnModalCancelarTexto}>Cancelar</Text>
                                </TouchableOpacity>
                                <TouchableOpacity
                                    style={[styles.btnModalConfirmar, { backgroundColor: '#D4AF37' }]}
                                    onPress={handleConfirmarFila}
                                >
                                    <Text style={[styles.btnModalConfirmarTexto, { color: '#000' }]}>Entrar na Fila</Text>
                                </TouchableOpacity>
                            </View>
                        </View>
                    </View>
                </TouchableWithoutFeedback>
            </Modal>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#0F0F10', paddingHorizontal: 20 },
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingTop: 10,
        marginBottom: 16,
    },
    marcaApp: { color: '#D4AF37', fontSize: 13, fontWeight: 'bold', letterSpacing: 2 },
    subMarca: { color: '#777', fontSize: 11, marginTop: 2 },
    btnBarbeiroIcone: {
        backgroundColor: '#1C1C1E',
        paddingVertical: 8,
        paddingHorizontal: 12,
        borderRadius: 8,
        borderWidth: 1,
        borderColor: '#333'
    },
    btnBarbeiroIconeTexto: { color: '#D4AF37', fontSize: 12, fontWeight: '600' },
    secaoTitulo: { color: '#FFF', fontSize: 15, fontWeight: 'bold', marginTop: 18, marginBottom: 12 },

    // BARBEARIAS (CARROSSEL)
    scrollBarbearias: { flexDirection: 'row', marginBottom: 6 },
    cardBarbearia: {
        backgroundColor: '#1C1C1E',
        paddingVertical: 14,
        paddingHorizontal: 18,
        borderRadius: 12,
        marginRight: 10,
        borderWidth: 1,
        borderColor: '#2A2A2E',
        minWidth: 180,
    },
    cardBarbeariaSelecionada: {
        backgroundColor: '#1A1810',
        borderColor: '#D4AF37',
    },
    nomeBarbeariaCard: { color: '#FFF', fontSize: 15, fontWeight: 'bold' },
    enderecoBarbeariaCard: { color: '#777', fontSize: 11, marginTop: 4 },
    textoCardSelecionado: { color: '#D4AF37' },
    textoEnderecoSelecionado: { color: '#BBB' },

    // DATAS
    scrollDatas: { flexDirection: 'row', marginBottom: 10 },
    cardDia: {
        backgroundColor: '#1C1C1E',
        paddingVertical: 14,
        paddingHorizontal: 16,
        borderRadius: 12,
        alignItems: 'center',
        marginRight: 10,
        borderWidth: 1,
        borderColor: '#2A2A2E',
        minWidth: 70
    },
    cardDiaSelecionado: {
        backgroundColor: '#D4AF37',
        borderColor: '#D4AF37',
    },
    diaSemana: { color: '#888', fontSize: 11, fontWeight: 'bold' },
    diaNumero: { color: '#FFF', fontSize: 18, fontWeight: 'bold', marginVertical: 4 },
    diaMes: { color: '#888', fontSize: 10, fontWeight: '600' },
    textoDiaSelecionado: { color: '#000' },

    // SERVIÇOS
    listaServicos: { gap: 10 },
    cardServico: {
        backgroundColor: '#1C1C1E',
        padding: 16,
        borderRadius: 10,
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        borderWidth: 1,
        borderColor: '#2A2A2E'
    },
    cardServicoSelecionado: {
        borderColor: '#D4AF37',
        backgroundColor: '#1A1810'
    },
    nomeServico: { color: '#FFF', fontSize: 15, fontWeight: '600' },
    duracaoServico: { color: '#666', fontSize: 12, marginTop: 4 },
    precoServico: { color: '#FFF', fontSize: 15, fontWeight: 'bold' },
    textoDourado: { color: '#D4AF37' },

    // LEGENDA
    legendaContainer: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        backgroundColor: '#161618',
        padding: 12,
        borderRadius: 8,
        marginBottom: 14,
        borderWidth: 1,
        borderColor: '#222'
    },
    itemLegenda: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    pontoLegenda: { width: 10, height: 10, borderRadius: 5 },
    textoLegenda: { color: '#888', fontSize: 11, fontWeight: '600' },

    // GRADE HORÁRIOS
    gridHorarios: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 20 },
    btnHorario: {
        width: '30.8%',
        backgroundColor: '#1C1C1E',
        paddingVertical: 14,
        borderRadius: 8,
        alignItems: 'center',
        borderWidth: 1,
        borderColor: '#D4AF37',
    },
    btnHorarioSelecionado: {
        backgroundColor: '#2E7D32',
        borderColor: '#2E7D32',
    },
    btnHorarioOcupado: {
        backgroundColor: '#2C1215',
        borderColor: '#842029',
    },
    textoHorario: { color: '#D4AF37', fontWeight: 'bold', fontSize: 13 },
    textoHorarioSelecionado: { color: '#FFF' },
    textoHorarioOcupado: { color: '#EA868F' },

    // FINALIZAR
    btnFinalizar: {
        backgroundColor: '#D4AF37',
        paddingVertical: 16,
        borderRadius: 12,
        alignItems: 'center',
        marginTop: 10,
    },
    btnDesabilitado: { backgroundColor: '#333', opacity: 0.6 },
    btnFinalizarTexto: { color: '#000', fontWeight: 'bold', fontSize: 15 },

    // TELA VAZIA
    containerVazio: { flex: 1, backgroundColor: '#0F0F10', justifyContent: 'center', alignItems: 'center', padding: 20 },
    iconeVazio: { fontSize: 50, marginBottom: 10 },
    tituloVazio: { color: '#FFF', fontSize: 24, fontWeight: 'bold' },
    descVazio: { color: '#888', fontSize: 13, marginTop: 4, marginBottom: 24, textAlign: 'center' },
    btnAcessarBarbeiro: { backgroundColor: '#D4AF37', paddingVertical: 14, paddingHorizontal: 24, borderRadius: 10 },
    btnTextBarbeiro: { color: '#000', fontWeight: 'bold', fontSize: 14 },

    // MODAIS
    modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.85)', justifyContent: 'center', padding: 20 },
    modalContent: { backgroundColor: '#1C1C1E', borderRadius: 16, padding: 24, borderWidth: 1, borderColor: '#333' },
    modalTitulo: { color: '#FFF', fontSize: 20, fontWeight: 'bold' },
    modalResumo: { color: '#AAA', fontSize: 14, marginTop: 6, marginBottom: 4 },
    modalSubResumo: { color: '#777', fontSize: 12, marginBottom: 16, lineHeight: 18 },
    modalLabel: { color: '#BBB', fontSize: 12, fontWeight: 'bold', marginTop: 12, marginBottom: 6 },
    modalInput: { backgroundColor: '#121214', color: '#FFF', padding: 12, borderRadius: 8, borderWidth: 1, borderColor: '#333' },
    modalBotoes: { flexDirection: 'row', gap: 12, marginTop: 22 },
    btnModalCancelar: { flex: 1, backgroundColor: '#2C2C2E', paddingVertical: 14, borderRadius: 8, alignItems: 'center' },
    btnModalCancelarTexto: { color: '#FFF', fontWeight: 'bold' },
    btnModalConfirmar: { flex: 1, backgroundColor: '#2E7D32', paddingVertical: 14, borderRadius: 8, alignItems: 'center' },
    btnModalConfirmarTexto: { color: '#FFF', fontWeight: 'bold' },
});