import React, { useState, useCallback } from 'react';
import {
    View, Text, TouchableOpacity, StyleSheet,
    Alert, ActivityIndicator, RefreshControl,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import * as Location from 'expo-location';
import { supabase } from '../services/supabase';
import { KeyboardAwareScrollView } from 'react-native-keyboard-aware-scroll-view';

function distanciaKm(lat1, lon1, lat2, lon2) {
    if ([lat1, lon1, lat2, lon2].some(v => v === null || v === undefined)) return null;
    const R = 6371;
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a = Math.sin(dLat / 2) ** 2
        + Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180)
        * Math.sin(dLon / 2) ** 2;
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export default function MarketplaceScreen({ navigation }) {
    const [cliente, setCliente] = useState(null);
    const [barbearias, setBarbearias] = useState([]);
    const [favoritos, setFavoritos] = useState([]);
    const [minhaPosicao, setMinhaPosicao] = useState(null);
    const [carregando, setCarregando] = useState(true);

    const carregar = useCallback(async () => {
        setCarregando(true);

        const { data: { user } } = await supabase.auth.getUser();
        if (user) {
            const { data: perfil } = await supabase.from('clientes')
                .select('*').eq('id', user.id).limit(1);
            setCliente(perfil?.[0] || null);

            const { data: favs } = await supabase.from('favoritos')
                .select('barbearia_id').eq('cliente_id', user.id);
            setFavoritos((favs || []).map(f => f.barbearia_id));
        } else {
            setCliente(null);
            setFavoritos([]);
        }

        const { data: lojas } = await supabase.from('barbearias')
            .select('*').order('nome');
        setBarbearias(lojas || []);

        const permissao = await Location.requestForegroundPermissionsAsync();
        if (permissao.status === 'granted') {
            const posicao = await Location.getCurrentPositionAsync({});
            setMinhaPosicao(posicao.coords);
        }

        setCarregando(false);
    }, []);

    useFocusEffect(useCallback(() => { carregar(); }, [carregar]));

    const alternarFavorito = async (barbearia) => {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user || !cliente) {
            Alert.alert(
                'Entre na sua conta',
                'Pra favoritar uma barbearia, crie sua conta ou entre.',
                [
                    { text: 'Agora não', style: 'cancel' },
                    { text: 'Entrar', onPress: () => navigation.navigate('LoginCliente') },
                ]
            );
            return;
        }

        if (favoritos.includes(barbearia.id)) {
            await supabase.from('favoritos').delete()
                .eq('cliente_id', user.id)
                .eq('barbearia_id', barbearia.id);
            setFavoritos(prev => prev.filter(id => id !== barbearia.id));
        } else {
            const { error } = await supabase.from('favoritos').insert({
                cliente_id: user.id,
                barbearia_id: barbearia.id,
            });
            if (!error) setFavoritos(prev => [...prev, barbearia.id]);
        }
    };

    const sair = async () => {
        await supabase.auth.signOut();
        setCliente(null);
        setFavoritos([]);
    };

    const lojasOrdenadas = [...barbearias]
        .map(b => ({
            ...b,
            distancia: minhaPosicao
                ? distanciaKm(minhaPosicao.latitude, minhaPosicao.longitude, b.latitude, b.longitude)
                : null,
            favorita: favoritos.includes(b.id),
        }))
        .sort((a, b) => {
            if (a.favorita !== b.favorita) return a.favorita ? -1 : 1;
            if (a.distancia === null) return 1;
            if (b.distancia === null) return -1;
            return a.distancia - b.distancia;
        });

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
            <View style={styles.topo}>
                <View>
                    <Text style={styles.logo}>BARBERFLOW</Text>
                    <Text style={styles.sublogo}>
                        {cliente ? `Olá, ${cliente.nome}` : 'Barbearias perto de você'}
                    </Text>
                </View>
                <TouchableOpacity
                    style={styles.btnDono}
                    onPress={() => navigation.navigate('LoginOwner')}
                >
                    <Text style={styles.btnDonoTexto}>Sou Barbeiro</Text>
                </TouchableOpacity>
            </View>

            {cliente ? (
                <TouchableOpacity style={styles.btnSairConta} onPress={sair}>
                    <Text style={styles.btnSairContaTexto}>Sair da minha conta</Text>
                </TouchableOpacity>
            ) : (
                <TouchableOpacity
                    style={styles.btnEntrar}
                    onPress={() => navigation.navigate('LoginCliente')}
                    activeOpacity={0.8}
                >
                    <Text style={styles.btnEntrarTexto}>Entrar ou criar minha conta</Text>
                </TouchableOpacity>
            )}

            <Text style={styles.label}>💈 Barbearias</Text>

            {lojasOrdenadas.length === 0 ? (
                <Text style={styles.vazio}>Nenhuma barbearia cadastrada ainda.</Text>
            ) : lojasOrdenadas.map(b => (
                <View key={b.id} style={styles.card}>
                    <TouchableOpacity
                        style={{ flex: 1 }}
                        onPress={() => navigation.navigate('Client', { barbeariaId: b.id })}
                        activeOpacity={0.8}
                    >
                        <Text style={styles.cardNome}>{b.nome}</Text>
                        <Text style={styles.cardDetalhe}>
                            {[b.endereco, b.cidade].filter(Boolean).join(' • ') || 'Endereço não informado'}
                        </Text>
                        {b.distancia !== null && (
                            <Text style={styles.cardDistancia}>
                                📍 {b.distancia < 1
                                    ? `${Math.round(b.distancia * 1000)} m de você`
                                    : `${b.distancia.toFixed(1).replace('.', ',')} km de você`}
                            </Text>
                        )}
                    </TouchableOpacity>
                    <TouchableOpacity onPress={() => alternarFavorito(b)} style={styles.btnFavorito}>
                        <Text style={styles.coracao}>{b.favorita ? '⭐' : '☆'}</Text>
                    </TouchableOpacity>
                </View>
            ))}
        </KeyboardAwareScrollView>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#0F0F10' },
    centro: { alignItems: 'center', justifyContent: 'center' },
    scroll: { padding: 24, paddingTop: 50, paddingBottom: 60 },
    topo: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
    logo: { color: '#D4AF37', fontWeight: 'bold', fontSize: 20, letterSpacing: 2 },
    sublogo: { color: '#777', fontSize: 12, marginTop: 2 },
    btnDono: { borderWidth: 1, borderColor: '#D4AF37', paddingVertical: 8, paddingHorizontal: 12, borderRadius: 8 },
    btnDonoTexto: { color: '#D4AF37', fontWeight: 'bold', fontSize: 13 },
    btnEntrar: {
        backgroundColor: '#D4AF37', padding: 16, borderRadius: 10,
        alignItems: 'center', marginBottom: 8,
    },
    btnEntrarTexto: { color: '#000', fontWeight: 'bold', fontSize: 16 },
    btnSairConta: { alignItems: 'center', padding: 10 },
    btnSairContaTexto: { color: '#F44336', fontWeight: 'bold', fontSize: 14 },
    label: { color: '#BBB', fontSize: 13, fontWeight: '600', marginBottom: 10, marginTop: 18 },
    vazio: { color: '#777', fontSize: 14 },
    card: {
        flexDirection: 'row', alignItems: 'center',
        backgroundColor: '#161618', borderRadius: 10, padding: 16, marginBottom: 10,
        borderWidth: 1, borderColor: '#2A2A2A',
    },
    cardNome: { color: '#FFF', fontWeight: 'bold', fontSize: 17 },
    cardDetalhe: { color: '#777', fontSize: 13, marginTop: 3 },
    cardDistancia: { color: '#D4AF37', fontSize: 13, fontWeight: '600', marginTop: 5 },
    btnFavorito: { padding: 8 },
    coracao: { fontSize: 24, color: '#D4AF37' },
});