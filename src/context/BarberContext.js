import React, { createContext, useState, useEffect, useContext } from 'react';
import { db } from '../services/firebaseConfig';
import {
    collection,
    addDoc,
    onSnapshot,
    doc,
    deleteDoc,
    updateDoc
} from 'firebase/firestore';

const BarberContext = createContext();

export function BarberProvider({ children }) {
    const [barbearias, setBarbearias] = useState([]);
    const [agendamentos, setAgendamentos] = useState([]);
    const [filaEspera, setFilaEspera] = useState([]);
    const [barbeariaLogada, setBarbeariaLogada] = useState(null);

    // 1. OUVINTE: Barbearias
    useEffect(() => {
        const unsub = onSnapshot(collection(db, 'barbearias'), (snapshot) => {
            const lista = snapshot.docs.map(doc => ({
                id: doc.id,
                ...doc.data()
            }));
            setBarbearias(lista);

            // Mantém a barbearia logada sincronizada em tempo real caso os serviços mudem
            setBarbeariaLogada(prev => {
                if (!prev) return null;
                return lista.find(b => b.id === prev.id) || prev;
            });
        });
        return () => unsub();
    }, []);

    // 2. OUVINTE: Agendamentos
    useEffect(() => {
        const unsub = onSnapshot(collection(db, 'agendamentos'), (snapshot) => {
            const lista = snapshot.docs.map(doc => ({
                id: doc.id,
                ...doc.data()
            }));
            setAgendamentos(lista);
        });
        return () => unsub();
    }, []);

    // 3. OUVINTE: Fila de Espera
    useEffect(() => {
        const unsub = onSnapshot(collection(db, 'filaEspera'), (snapshot) => {
            const lista = snapshot.docs.map(doc => ({
                id: doc.id,
                ...doc.data()
            }));
            setFilaEspera(lista);
        });
        return () => unsub();
    }, []);

    // Cadastrar nova barbearia
    const adicionarBarbearia = async (novaBarbearia) => {
        try {
            await addDoc(collection(db, 'barbearias'), {
                ...novaBarbearia,
                pin: novaBarbearia.pin || '1234',
                servicos: novaBarbearia.servicos && novaBarbearia.servicos.length > 0
                    ? novaBarbearia.servicos
                    : [{ id: 's1', nome: 'Corte Tradicional', preco: 'R$ 40,00', duracao: '30 min' }]
            });
        } catch (e) {
            console.error("Erro ao salvar barbearia:", e);
        }
    };

    // ATUALIZAR SERVIÇOS/PREÇOS DA BARBEARIA NO FIREBASE
    const atualizarServicosBarbearia = async (barbeariaId, novosServicos) => {
        try {
            const ref = doc(db, 'barbearias', barbeariaId);
            await updateDoc(ref, {
                servicos: novosServicos
            });
        } catch (e) {
            console.error("Erro ao atualizar serviços:", e);
            throw e;
        }
    };

    const realizarAgendamento = async (novoAgendamento) => {
        try {
            await addDoc(collection(db, 'agendamentos'), novoAgendamento);
        } catch (e) {
            console.error("Erro ao salvar agendamento:", e);
        }
    };

    const entrarNaFila = async (itemFila) => {
        try {
            await addDoc(collection(db, 'filaEspera'), itemFila);
        } catch (e) {
            console.error("Erro ao entrar na fila:", e);
        }
    };

    const cancelarAgendamento = async (agendamentoId) => {
        try {
            const agendamentoCancelado = agendamentos.find(a => a.id === agendamentoId);
            await deleteDoc(doc(db, 'agendamentos', agendamentoId));

            const proximoDaFila = filaEspera.find(
                f => f.barbeariaId === agendamentoCancelado?.barbeariaId &&
                    f.data === agendamentoCancelado?.data &&
                    f.horario === agendamentoCancelado?.horario
            );

            return proximoDaFila;
        } catch (e) {
            console.error("Erro ao desmarcar:", e);
        }
    };

    return (
        <BarberContext.Provider value={{
            barbearias,
            adicionarBarbearia,
            atualizarServicosBarbearia,
            agendamentos,
            realizarAgendamento,
            filaEspera,
            entrarNaFila,
            cancelarAgendamento,
            barbeariaLogada,
            setBarbeariaLogada
        }}>
            {children}
        </BarberContext.Provider>
    );
}

export function useBarber() {
    return useContext(BarberContext);
}