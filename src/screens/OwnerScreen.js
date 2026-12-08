import React, { useState } from 'react';
import {
    View,
    Text,
    TextInput,
    TouchableOpacity,
    StyleSheet,
    ScrollView,
    Alert,
    Linking
} from 'react-native';
import { useBarber } from '../context/BarberContext';

export default function OwnerScreen({ navigation }) {
    const {
        barbeariaLogada,
        adicionarBarbearia,
        atualizarServicosBarbearia,
        agendamentos,
        cancelarAgendamento
    } = useBarber();

    // Estados para Cadastro de Nova Barbearia
    const [nome, setNome] = useState('');
    const [whatsapp, setWhatsapp] = useState('');
    const [endereco, setEndereco] = useState('');
    const [pin, setPin] = useState('');

    const [servicosLista, setServicosLista] = useState([]);
    const [nomeServico, setNomeServico] = useState('');
    const [precoServico, setPrecoServico] = useState('');

    // Estados para Adicionar Serviço na Barbearia Já Existente (Logada)
    const [novoServicoLogado, setNovoServicoLogado] = useState('');
    const [novoPrecoLogado, setNovoPrecoLogado] = useState('');

    const agendamentosFiltrados = barbeariaLogada
        ? agendamentos.filter(ag => ag.barbeariaId === barbeariaLogada.id)
        : [];

    // 1. ADICIONAR SERVIÇO NA LISTA DO NOVO CADASTRO
    const handleAdicionarServicoCadastro = () => {
        if (!nomeServico.trim() || !precoServico.trim()) {
            Alert.alert("Atenção", "Preencha o nome e o valor do serviço!");
            return;
        }

        const novoItem = {
            id: String(Date.now()),
            nome: nomeServico,
            preco: precoServico.startsWith('R$') ? precoServico : `R$ ${precoServico}`,
            duracao: '30 min',
        };

        setServicosLista([...servicosLista, novoItem]);
        setNomeServico('');
        setPrecoServico('');
    };

    const handleRemoverServicoCadastro = (id) => {
        setServicosLista(servicosLista.filter(s => s.id !== id));
    };

    // 2. CONCLUIR CADASTRO DE UMA NOVA BARBEARIA
    const handleCadastrarBarbearia = () => {
        if (!nome.trim() || !whatsapp.trim() || !pin.trim()) {
            Alert.alert("Atenção", "Preencha nome, WhatsApp e defina um PIN de 4 dígitos!");
            return;
        }

        if (servicosLista.length === 0) {
            Alert.alert("Atenção", "Adicione pelo menos 1 serviço!");
            return;
        }

        adicionarBarbearia({
            nome,
            whatsapp,
            pin,
            endereco: endereco || 'Endereço não informado',
            servicos: servicosLista,
        });

        Alert.alert(
            "Sucesso! 🎉",
            `A unidade "${nome}" foi cadastrada com o PIN: ${pin}`,
            [{ text: "OK", onPress: () => navigation.navigate('Client') }]
        );

        setNome(''); setWhatsapp(''); setEndereco(''); setPin(''); setServicosLista([]);
    };

    // 3. ADICIONAR NOVO SERVIÇO NA BARBEARIA JÁ LOGADA
    const handleAdicionarServicoLogado = async () => {
        if (!novoServicoLogado.trim() || !novoPrecoLogado.trim()) {
            Alert.alert("Atenção", "Preencha o nome do serviço e o valor!");
            return;
        }

        const precoFormatado = novoPrecoLogado.startsWith('R$') ? novoPrecoLogado : `R$ ${novoPrecoLogado}`;
        const novoItem = {
            id: String(Date.now()),
            nome: novoServicoLogado,
            preco: precoFormatado,
            duracao: '30 min'
        };

        const listaAtual = barbeariaLogada.servicos || [];
        const listaAtualizada = [...listaAtual, novoItem];

        try {
            await atualizarServicosBarbearia(barbeariaLogada.id, listaAtualizada);
            Alert.alert("Sucesso! ✂️", `Serviço "${novoServicoLogado}" adicionado!`);
            setNovoServicoLogado('');
            setNovoPrecoLogado('');
        } catch (e) {
            Alert.alert("Erro", "Não foi possível salvar o novo serviço.");
        }
    };

    // 4. REMOVER SERVIÇO DA BARBEARIA LOGADA
    const handleRemoverServicoLogado = async (servicoId) => {
        const listaAtual = barbeariaLogada.servicos || [];
        if (listaAtual.length <= 1) {
            Alert.alert("Atenção", "Você deve manter pelo menos 1 serviço cadastrado!");
            return;
        }

        const listaAtualizada = listaAtual.filter(s => s.id !== servicoId);

        try {
            await atualizarServicosBarbearia(barbeariaLogada.id, listaAtualizada);
            Alert.alert("Removido", "O serviço foi excluído do seu cardápio.");
        } catch (e) {
            Alert.alert("Erro", "Não foi possível remover o serviço.");
        }
    };

    // 5. CANCELAR HORÁRIO E AVISAR WHATSAPP
    const handleCancelarCorte = async (id) => {
        try {
            const proximoSuplente = await cancelarAgendamento(id);

            if (proximoSuplente) {
                const nomeClienteFila = proximoSuplente.cliente || proximoSuplente.nome || 'Cliente';
                const telefoneBruto = String(
                    proximoSuplente.telefone ||
                    proximoSuplente.whatsapp ||
                    proximoSuplente.celular ||
                    proximoSuplente.tel ||
                    ''
                );
                let apenasNumeros = telefoneBruto.replace(/\D/g, '');

                if (apenasNumeros.length === 10 || apenasNumeros.length === 11) {
                    apenasNumeros = `55${apenasNumeros}`;
                }

                const msg = `Olá ${nomeClienteFila}! Uma vaga abriu para o corte das ${proximoSuplente.horario || ''} do dia ${proximoSuplente.data || ''}. Deseja confirmar seu agendamento?`;
                const linkWhatsApp = `https://wa.me/${apenasNumeros}?text=${encodeURIComponent(msg)}`;

                Alert.alert(
                    "Vaga Liberada! 🎉",
                    `O cliente ${nomeClienteFila} está na fila de espera!\n\nDeseja chamá-lo no WhatsApp para confirmar o horário?`,
                    [
                        { text: "Depois", style: "cancel" },
                        {
                            text: "Chamar no WhatsApp",
                            onPress: async () => {
                                if (!apenasNumeros) {
                                    Alert.alert("Telefone não encontrado", "Este agendamento não possui telefone válido.");
                                    return;
                                }
                                try {
                                    await Linking.openURL(linkWhatsApp);
                                } catch (err) {
                                    Alert.alert("Erro", "Não foi possível abrir o WhatsApp.");
                                }
                            }
                        }
                    ]
                );
            } else {
                Alert.alert("Cancelado", "O horário foi desmarcado e está liberado na agenda novamente.");
            }
        } catch (error) {
            console.error("Erro ao cancelar corte:", error);
            Alert.alert("Erro", "Ocorreu um erro ao desmarcar o agendamento.");
        }
    };

    return (
        <View style={{ flex: 1, backgroundColor: '#0F0F10' }}>
            <ScrollView
                style={styles.container}
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={{ paddingBottom: 150 }}
            >
                <TouchableOpacity onPress={() => navigation.navigate('Client')} style={{ marginBottom: 16 }}>
                    <Text style={{ color: '#D4AF37', fontWeight: '600' }}>← Ir para Tela de Clientes</Text>
                </TouchableOpacity>

                {/* MODO 1: BARBEARIA LOGADA (GERENCIA AGENDA + SERVIÇOS) */}
                {barbeariaLogada ? (
                    <>
                        {/* AGENDA */}
                        <Text style={styles.title}>Agenda: {barbeariaLogada.nome}</Text>
                        <Text style={styles.subtitle}>Horários agendados hoje para esta unidade:</Text>

                        {agendamentosFiltrados.length === 0 ? (
                            <View style={styles.boxVazia}>
                                <Text style={styles.textoVazio}>Nenhum horário marcado ainda hoje.</Text>
                            </View>
                        ) : (
                            agendamentosFiltrados.map((ag) => (
                                <View key={ag.id} style={styles.cardAgendamento}>
                                    <View>
                                        <Text style={styles.agHora}>{ag.horario} - {ag.data}</Text>
                                        <Text style={styles.agServico}>{ag.servico} ({ag.preco})</Text>
                                        <Text style={{ color: '#777', fontSize: 11 }}>Cliente: {ag.cliente}</Text>
                                    </View>
                                    <TouchableOpacity
                                        style={styles.btnDesmarcar}
                                        onPress={() => handleCancelarCorte(ag.id)}
                                    >
                                        <Text style={styles.btnDesmarcarText}>Desmarcar</Text>
                                    </TouchableOpacity>
                                </View>
                            ))
                        )}

                        <View style={styles.divisor} />

                        {/* GERENCIAMENTO DE SERVIÇOS & PREÇOS */}
                        <Text style={styles.title}>✂️ Cardápio de Serviços & Preços</Text>
                        <Text style={styles.subtitle}>Gerencie os preços ou adicione novos cortes:</Text>

                        {/* LISTA ATUAL */}
                        <View style={styles.boxListaServicos}>
                            {(barbeariaLogada.servicos || []).map((item) => (
                                <View key={item.id} style={styles.itemServicoCadastrado}>
                                    <Text style={styles.nomeItem}>
                                        {item.nome} - <Text style={styles.precoItem}>{item.preco}</Text>
                                    </Text>
                                    <TouchableOpacity onPress={() => handleRemoverServicoLogado(item.id)}>
                                        <Text style={styles.btnLixeira}>🗑️</Text>
                                    </TouchableOpacity>
                                </View>
                            ))}
                        </View>

                        {/* ADICIONAR NOVO SERVIÇO NA UNIDADE */}
                        <Text style={styles.label}>Adicionar Novo Serviço ou Atualizar Valor:</Text>
                        <View style={styles.linhaAdicionar}>
                            <TextInput
                                style={[styles.input, { flex: 2 }]}
                                placeholder="Nome (ex: Barboterapia)"
                                placeholderTextColor="#666"
                                value={novoServicoLogado}
                                onChangeText={setNovoServicoLogado}
                            />
                            <TextInput
                                style={[styles.input, { flex: 1 }]}
                                placeholder="Preço (ex: 50)"
                                placeholderTextColor="#666"
                                keyboardType="numeric"
                                value={novoPrecoLogado}
                                onChangeText={setNovoPrecoLogado}
                            />
                            <TouchableOpacity style={styles.btnAdd} onPress={handleAdicionarServicoLogado}>
                                <Text style={styles.btnAddText}>+ Salvar</Text>
                            </TouchableOpacity>
                        </View>
                    </>
                ) : (
                    /* MODO 2: CADASTRO DE NOVA BARBEARIA */
                    <>
                        <Text style={styles.title}>Cadastre sua Barbearia</Text>
                        <Text style={styles.subtitle}>Preencha os dados e defina o PIN de acesso exclusivo:</Text>

                        <Text style={styles.label}>Nome do Estabelecimento</Text>
                        <TextInput
                            style={styles.input}
                            placeholder="Ex: Barber Shop VIP"
                            placeholderTextColor="#666"
                            value={nome}
                            onChangeText={setNome}
                        />

                        <Text style={styles.label}>Defina o PIN de Acesso (4 dígitos)</Text>
                        <TextInput
                            style={styles.input}
                            placeholder="Ex: 4321"
                            placeholderTextColor="#666"
                            keyboardType="numeric"
                            maxLength={6}
                            value={pin}
                            onChangeText={setPin}
                        />

                        <Text style={styles.label}>WhatsApp de Contato</Text>
                        <TextInput
                            style={styles.input}
                            placeholder="(11) 99999-9999"
                            placeholderTextColor="#666"
                            keyboardType="phone-pad"
                            value={whatsapp}
                            onChangeText={setWhatsapp}
                        />

                        <Text style={styles.label}>Endereço ou Bairro</Text>
                        <TextInput
                            style={styles.input}
                            placeholder="Rua Central, 100"
                            placeholderTextColor="#666"
                            value={endereco}
                            onChangeText={setEndereco}
                        />

                        <Text style={[styles.label, { marginTop: 20, color: '#D4AF37' }]}>
                            ✂️ Cardápio Inicial de Serviços
                        </Text>

                        <View style={styles.linhaAdicionar}>
                            <TextInput
                                style={[styles.input, { flex: 2 }]}
                                placeholder="Serviço (ex: Barba)"
                                placeholderTextColor="#666"
                                value={nomeServico}
                                onChangeText={setNomeServico}
                            />
                            <TextInput
                                style={[styles.input, { flex: 1 }]}
                                placeholder="Valor (35,00)"
                                placeholderTextColor="#666"
                                keyboardType="numeric"
                                value={precoServico}
                                onChangeText={setPrecoServico}
                            />
                            <TouchableOpacity style={styles.btnAdd} onPress={handleAdicionarServicoCadastro}>
                                <Text style={styles.btnAddText}>+ Add</Text>
                            </TouchableOpacity>
                        </View>

                        {servicosLista.length > 0 && (
                            <View style={styles.boxListaServicos}>
                                {servicosLista.map((item) => (
                                    <View key={item.id} style={styles.itemServicoCadastrado}>
                                        <Text style={styles.nomeItem}>{item.nome} - <Text style={styles.precoItem}>{item.preco}</Text></Text>
                                        <TouchableOpacity onPress={() => handleRemoverServicoCadastro(item.id)}>
                                            <Text style={styles.btnLixeira}>🗑️</Text>
                                        </TouchableOpacity>
                                    </View>
                                ))}
                            </View>
                        )}

                        <TouchableOpacity style={styles.btnSalvar} onPress={handleCadastrarBarbearia} activeOpacity={0.8}>
                            <Text style={styles.btnText}>Concluir Cadastro da Barbearia</Text>
                        </TouchableOpacity>
                    </>
                )}
            </ScrollView>
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, padding: 20 },
    title: { fontSize: 22, fontWeight: 'bold', color: '#FFF', marginTop: 6 },
    subtitle: { color: '#777', fontSize: 13, marginBottom: 16, marginTop: 4 },
    cardAgendamento: {
        backgroundColor: '#1C1C1E',
        padding: 16,
        borderRadius: 10,
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 10,
        borderWidth: 1,
        borderColor: '#333',
    },
    agHora: { color: '#D4AF37', fontWeight: 'bold', fontSize: 15 },
    agServico: { color: '#FFF', fontSize: 13, marginTop: 2 },
    btnDesmarcar: { backgroundColor: '#842029', paddingVertical: 8, paddingHorizontal: 12, borderRadius: 6 },
    btnDesmarcarText: { color: '#FFF', fontSize: 12, fontWeight: 'bold' },
    boxVazia: { padding: 18, backgroundColor: '#161618', borderRadius: 8, alignItems: 'center', marginBottom: 10 },
    textoVazio: { color: '#666', fontSize: 13 },
    divisor: { height: 1, backgroundColor: '#222', marginVertical: 24 },
    label: { color: '#BBB', fontSize: 13, fontWeight: '600', marginBottom: 6, marginTop: 12 },
    input: { backgroundColor: '#1C1C1E', color: '#FFF', padding: 12, borderRadius: 8, borderWidth: 1, borderColor: '#333' },
    linhaAdicionar: { flexDirection: 'row', gap: 8, alignItems: 'center', marginBottom: 10 },
    btnAdd: { backgroundColor: '#D4AF37', paddingVertical: 12, paddingHorizontal: 16, borderRadius: 8 },
    btnAddText: { color: '#000', fontWeight: 'bold', fontSize: 13 },
    boxListaServicos: { backgroundColor: '#161618', borderRadius: 8, padding: 12, marginBottom: 10, gap: 10, borderWidth: 1, borderColor: '#222' },
    itemServicoCadastrado: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#252528' },
    nomeItem: { color: '#FFF', fontSize: 14 },
    precoItem: { color: '#D4AF37', fontWeight: 'bold' },
    btnLixeira: { fontSize: 16, paddingHorizontal: 6 },
    btnSalvar: { backgroundColor: '#D4AF37', padding: 16, borderRadius: 10, alignItems: 'center', marginTop: 24 },
    btnText: { fontWeight: 'bold', fontSize: 16, color: '#000' },
});