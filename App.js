import React, { useEffect, useState, useRef } from 'react';
import {
  StyleSheet,
  Text,
  View,
  FlatList,
  Image,
  TouchableOpacity,
  ActivityIndicator,
  TextInput,
  ScrollView,
  Animated,
  Easing, // Import Easing para transições mais suaves
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons, FontAwesome } from '@expo/vector-icons';
import { Audio } from 'expo-av'; // Importar Audio do expo-av

// Componente de animação da Pokébola
const PokeballAnimation = ({ onAnimationEnd }) => {
  // Valores de animação para cada efeito
  const pokeballScale = useRef(new Animated.Value(0)).current;
  const pokeballOpacity = useRef(new Animated.Value(1)).current;
  const flashScale = useRef(new Animated.Value(0)).current;
  const flashOpacity = useRef(new Animated.Value(0)).current;
  const backgroundOpacity = useRef(new Animated.Value(1)).current;
  const soundInstance = useRef(null); // Ref para garantir que o som toque uma única vez

  useEffect(() => {
    const playSoundAndAnimate = async () => {
      // Garante que o som só será carregado e tocado uma vez
      if (!soundInstance.current) {
        try {
          const { sound } = await Audio.Sound.createAsync(
             require('./assets/pokebola.mp3'), // Certifique-se que o caminho está correto
             { volume: 0.5 } // Volume reduzido para 50%
          );
          soundInstance.current = sound;
          await sound.playAsync();
        } catch (err) {
          console.log("Erro ao tocar o som:", err);
        }
      }

      // Orquestra a sequência completa de animações para durar ~5 segundos
      Animated.sequence([
        // 1. A Pokébola "salta" na tela (800ms)
        Animated.timing(pokeballScale, {
          toValue: 1,
          duration: 800,
          easing: Easing.bounce,
          useNativeDriver: true,
        }),
        // Pausa longa para sincronizar com o som (1500ms)
        Animated.delay(1500),

        // 2. Um pequeno "bounce" para dar vida (450ms)
        Animated.sequence([
          Animated.timing(pokeballScale, { toValue: 1.1, duration: 150, useNativeDriver: true }),
          Animated.timing(pokeballScale, { toValue: 0.95, duration: 150, useNativeDriver: true }),
          Animated.timing(pokeballScale, { toValue: 1.05, duration: 150, useNativeDriver: true }),
        ]),
        // Outra pausa longa (1850ms)
        Animated.delay(1850),

        // 3. Animação final em paralelo (400ms)
        Animated.parallel([
          Animated.timing(pokeballScale, {
            toValue: 0,
            duration: 400,
            easing: Easing.in(Easing.ease),
            useNativeDriver: true,
          }),
          Animated.timing(pokeballOpacity, {
            toValue: 0,
            duration: 400,
            useNativeDriver: true,
          }),
           Animated.timing(backgroundOpacity, {
            toValue: 0,
            duration: 400,
            useNativeDriver: true,
          }),
          Animated.sequence([
            Animated.timing(flashOpacity, { toValue: 1, duration: 100, useNativeDriver: true }),
            Animated.timing(flashOpacity, { toValue: 0, duration: 300, useNativeDriver: true }),
          ]),
          Animated.timing(flashScale, {
            toValue: 3,
            duration: 400,
            useNativeDriver: true,
          }),
        ]),
      ]).start(() => {
        if (onAnimationEnd) {
          onAnimationEnd();
        }
      });
    };

    playSoundAndAnimate();
    
    // Limpeza ao desmontar o componente
    return () => {
        if(soundInstance.current) {
            soundInstance.current.unloadAsync();
        }
    }

  }, [onAnimationEnd]);

  // Renderiza a animação
  return (
    <Animated.View style={[styles.pokeballLoadingContainer, { opacity: backgroundOpacity }]}>
      <View style={styles.pokeballAnimContainer}>
        <Animated.View
          style={[
            styles.pokeballFlash,
            {
              opacity: flashOpacity,
              transform: [{ scale: flashScale }],
            },
          ]}
        />
        <Animated.Image
          source={require('./assets/pokebola.png')}
          style={[
            styles.pokeballImage,
            {
              opacity: pokeballOpacity,
              transform: [{ scale: pokeballScale }],
            },
          ]}
        />
      </View>
       <Text style={styles.loadingText}>Carregando...</Text>
    </Animated.View>
  );
};

// Componente para exibir os detalhes de um Pokémon
const PokemonDetails = ({ pokemon, onSelectPokemon, isFavorite, onToggleFavorite }) => {
  const [evolutionChain, setEvolutionChain] = useState([]);
  const [evolutionLoading, setEvolutionLoading] = useState(true);
  const [sound, setSound] = useState(); // Estado para gerenciar o objeto de som

  const typeColors = {
    normal: "#A8A77A", fire: "#EE8130", water: "#6390F0",
    electric: "#F7D02C", grass: "#7AC74C", ice: "#96D9D6",
    fighting: "#C22E28", poison: "#A33EA1", ground: "#E2BF65",
    flying: "#A98FF3", psychic: "#F95587", bug: "#A6B91A",
    rock: "#B6A136", ghost: "#735797", dragon: "#6F35FC",
    steel: "#B7B7CE", dark: "#705746", fairy: "#D685AD",
  };

  async function playPokemonCry() {
    // Para o som anterior se estiver tocando
    if (sound) {
        await sound.stopAsync();
        await sound.unloadAsync();
        setSound(undefined);
    }

    if (pokemon.cries?.latest) {
      try {
        const { sound: newSound } = await Audio.Sound.createAsync(
           { uri: pokemon.cries.latest }
        );
        setSound(newSound);
        await newSound.playAsync(); 
      } catch (error) {
        console.log("Erro ao tocar o som do Pokémon:", error)
      }
    }
  }

  useEffect(() => {
    playPokemonCry();
    setEvolutionLoading(true);
    fetchEvolutionChain(pokemon.species.url);

    // Efeito de limpeza para descarregar o som quando o componente é desmontado
    return () => {
        if (sound) {
            sound.unloadAsync();
        }
    }
  }, [pokemon]); // Roda sempre que o pokémon mudar


  const fetchEvolutionChain = async (speciesUrl) => {
    try {
      const speciesRes = await fetch(speciesUrl);
      const speciesData = await speciesRes.json();
      const evolutionChainRes = await fetch(speciesData.evolution_chain.url);
      const evolutionChainData = await evolutionChainRes.json();

      let evolutions = [];
      let evolutionData = evolutionChainData.chain;

      while (evolutionData) {
        const pokemonName = evolutionData.species.name;
        const pokemonRes = await fetch(`https://pokeapi.co/api/v2/pokemon/${pokemonName}`);
        const pokemonData = await pokemonRes.json();
        evolutions.push(pokemonData);
        evolutionData = evolutionData.evolves_to[0];
      }

      setEvolutionChain(evolutions);
      setEvolutionLoading(false);
    } catch (error) {
      console.error("Erro ao carregar cadeia de evolução:", error);
      setEvolutionLoading(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.detailsContainer}>
      <View style={styles.detailsCard}>
        <Image
          source={{ uri: pokemon.sprites.other["official-artwork"].front_default }}
          style={styles.detailsImage}
        />
        <Text style={styles.detailsName}>
          {pokemon.name.toUpperCase()}
        </Text>
        <TouchableOpacity onPress={onToggleFavorite} style={styles.favoriteButton}>
          <Text style={styles.favoriteText}>{isFavorite ? "★" : "☆"}</Text>
        </TouchableOpacity>
        <View style={styles.typeContainer}>
          {pokemon.types.map((typeInfo) => (
            <View
              key={typeInfo.type.name}
              style={[
                styles.typeBadge,
                { backgroundColor: typeColors[typeInfo.type.name] },
              ]}
            >
              <Text style={styles.typeText}>
                {typeInfo.type.name.toUpperCase()}
              </Text>
            </View>
          ))}
        </View>
        <View style={styles.infoContainer}>
          <Text style={styles.infoText}>
            <Text style={styles.infoLabel}>ID: </Text>#{pokemon.id}
          </Text>
          <Text style={styles.infoText}>
            <Text style={styles.infoLabel}>Altura: </Text>
            {(pokemon.height / 10).toFixed(1)} m
          </Text>
          <Text style={styles.infoText}>
            <Text style={styles.infoLabel}>Peso: </Text>
            {(pokemon.weight / 10).toFixed(1)} kg
          </Text>
        </View>
      </View>
      <View style={styles.evolutionContainer}>
        <Text style={styles.evolutionTitle}>Evoluções</Text>
        {evolutionLoading ? (
          <ActivityIndicator size="small" color="#fff" />
        ) : (
          <View style={styles.evolutionList}>
            {evolutionChain.map((evo, index) => (
              <TouchableOpacity
                key={index}
                style={styles.evolutionItem}
                onPress={() => onSelectPokemon(evo)}
              >
                <View style={styles.evolutionCard}>
                  <Image
                    source={{ uri: evo.sprites.versions["generation-v"]["black-white"].animated.front_default }}
                    style={styles.evolutionImage}
                  />
                  <Text style={styles.evolutionName}>{evo.name.toUpperCase()}</Text>
                </View>
              </TouchableOpacity>
            ))}
          </View>
        )}
      </View>
    </ScrollView>
  );
};


export default function App() {
  const [pokemons, setPokemons] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [favoritePokemons, setFavoritePokemons] = useState([]);
  const [showingFavorites, setShowingFavorites] = useState(false);
  const [isWelcomeScreenVisible, setIsWelcomeScreenVisible] = useState(true);
  const [isAnimating, setIsAnimating] = useState(false);
  const [loadingText, setLoadingText] = useState("Iniciando o sistema...");

  const loadingMessages = [
    "Sincronizando Pokédex...",
    "Carregando dados...",
    "Conectando ao Professor Oak...",
    "Preparando a aventura...",
  ];

  useEffect(() => {
    if (loading || isAnimating) {
      let index = 0;
      const interval = setInterval(() => {
        index = (index + 1) % loadingMessages.length;
        setLoadingText(loadingMessages[index]);
      }, 2000);
      return () => clearInterval(interval);
    }
  }, [loading, isAnimating]);

  const saveFavorites = async (favorites) => {
    try {
      await AsyncStorage.setItem("favoritePokemons", JSON.stringify(favorites));
    } catch (e) {
      console.error("Erro ao salvar favoritos:", e);
    }
  };

  const loadFavorites = async () => {
    try {
      const favorites = await AsyncStorage.getItem("favoritePokemons");
      if (favorites !== null) {
        setFavoritePokemons(JSON.parse(favorites));
      }
    } catch (e) {
      console.error("Erro ao carregar favoritos:", e);
    }
  };

  useEffect(() => {
    async function fetchPokemons() {
      try {
        const response = await fetch("https://pokeapi.co/api/v2/pokemon?limit=151");
        const data = await response.json();

        const detailed = await Promise.all(
          data.results.map(async (pokemon) => {
            const res = await fetch(pokemon.url);
            return await res.json();
          })
        );

        setPokemons(detailed);
        setLoading(false);
      } catch (error) {
        console.error("Erro ao carregar Pokémons:", error);
      }
    }
    fetchPokemons();
    loadFavorites();
  }, []);

  const dataToDisplay = showingFavorites ? favoritePokemons : pokemons.filter((pokemon) =>
    pokemon.name.toLowerCase().includes(searchTerm.toLowerCase())
  );
  
  const handleToggleFavorite = () => {
    const isFavorite = favoritePokemons.some((fav) => fav.id === selected.id);
    let newFavorites;
    if (isFavorite) {
      newFavorites = favoritePokemons.filter((fav) => fav.id !== selected.id);
    } else {
      newFavorites = [...favoritePokemons, selected];
    }
    setFavoritePokemons(newFavorites);
    saveFavorites(newFavorites);
  };

  const handleGoBack = () => {
    if (selected) {
      setSelected(null);
    } else if (showingFavorites) {
      setShowingFavorites(false);
    } else {
      setIsWelcomeScreenVisible(true);
    }
  };

  const startAnimationAndApp = () => {
    setIsAnimating(true);
  };

  const handleAnimationEnd = () => {
    setIsWelcomeScreenVisible(false);
    setIsAnimating(false);
  };

  // Renderiza a animação após o clique
  if (isAnimating) {
    // Agora o próprio componente de animação controla o fundo e o texto
    return <PokeballAnimation onAnimationEnd={handleAnimationEnd} />;
  }

  // Renderiza a tela de boas-vindas
  if (isWelcomeScreenVisible) {
    return (
      <View style={styles.welcomeContainer}>
        <Image
          source={{ uri: "https://raw.githubusercontent.com/PokeAPI/media/master/logo/pokeapi_256.png" }}
          style={styles.welcomeLogo}
        />
        <Text style={styles.welcomeTitle}>Bem-vindo à Pokédex!</Text>
        <TouchableOpacity 
          style={styles.startButton} 
          onPress={startAnimationAndApp}
        >
          <Text style={styles.startButtonText}>Começar</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#fff" />
        <Text style={styles.loadingText}>{loadingText}</Text>
      </View>
    );
  }

  return (
    <View style={styles.appContainer}>
      <StatusBar style="light" />
      <View style={styles.pokedexShell}>
        <View style={styles.topDetails}>
          <View style={styles.sensorContainer}>
            <View style={styles.sensorOuter}>
              <View style={styles.sensorInner} />
            </View>
          </View>
          <View style={styles.lightsContainer}>
            <View style={[styles.light, styles.greenLight]} />
            <View style={[styles.light, styles.yellowLight]} />
            <View style={[styles.light, styles.redLight]} />
          </View>
        </View>

        <View style={styles.dividerLine} />

        <View style={styles.screenFrame}>
          <View style={styles.screen}>
            {selected ? (
              <PokemonDetails
                pokemon={selected}
                onSelectPokemon={setSelected}
                isFavorite={favoritePokemons.some((fav) => fav.id === selected.id)}
                onToggleFavorite={handleToggleFavorite}
              />
            ) : (
              <View style={styles.listContainer}>
                <TextInput
                  style={styles.searchInput}
                  placeholder="Buscar Pokémon..."
                  placeholderTextColor="#bbb"
                  value={searchTerm}
                  onChangeText={setSearchTerm}
                />
                {dataToDisplay.length === 0 ? (
                  <View style={styles.emptyListMessage}>
                    <Text style={styles.emptyListText}>
                      {showingFavorites ? "Nenhum Pokémon favorito encontrado." : "Nenhum Pokémon encontrado."}
                    </Text>
                  </View>
                ) : (
                  <FlatList
                    data={dataToDisplay}
                    keyExtractor={(item) => item.id.toString()}
                    numColumns={2}
                    contentContainerStyle={styles.list}
                    renderItem={({ item }) => (
                      <TouchableOpacity
                        style={styles.pokemonCard}
                        onPress={() => setSelected(item)}
                      >
                        <Image
                          source={{
                            uri: item.sprites.versions["generation-v"]["black-white"].animated.front_default,
                          }}
                          style={styles.pokemonImage}
                        />
                        <Text style={styles.pokemonName}>
                          {item.name.toUpperCase()}
                        </Text>
                      </TouchableOpacity>
                    )}
                  />
                )}
              </View>
            )}
          </View>
        </View>

        <View style={styles.bottomBar}>
          <View style={styles.leftButtonsContainer}>
            <TouchableOpacity
              onPress={() => setSelected(null)}
              style={styles.blueButton}
            >
              <Ionicons name="home" size={28} color="white" />
            </TouchableOpacity>
            <TouchableOpacity
              onPress={handleGoBack}
              style={styles.greenButton}
            >
              <Ionicons name="arrow-back" size={22} color="white" />
            </TouchableOpacity>
              <TouchableOpacity 
              onPress={() => setShowingFavorites(!showingFavorites)} 
              style={styles.favoritesButton}
            >
              <FontAwesome name={showingFavorites ? "list" : "star"} size={20} color="white" />
            </TouchableOpacity>
          </View>
          <View style={styles.rightButtonsContainer}>
            <View style={styles.dpadContainer}>
                <View style={[styles.dpadButton, styles.dpadUp]} />
                <View style={[styles.dpadButton, styles.dpadDown]} />
                <View style={[styles.dpadButton, styles.dpadLeft]} />
                <View style={[styles.dpadButton, styles.dpadRight]} />
                <View style={[styles.dpadButton, styles.dpadCenter]} />
            </View>
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  appContainer: {
    flex: 1,
    backgroundColor: "#B62A2B", // Cor de fundo principal agora é o vermelho da Pokédex
  },
   loadingContainer: {
    flex: 1,
    backgroundColor: '#B62A2B',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pokeballLoadingContainer: {
    flex: 1,
    backgroundColor: "#B62A2B",
    alignItems: "center",
    justifyContent: "center",
  },
  pokeballImage: {
    width: 150,
    height: 150,
    resizeMode: 'contain',
  },
  pokeballAnimContainer: {
    width: 150,
    height: 150,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  pokeballFlash: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: 'white',
    position: 'absolute',
  },
  loadingText: {
    color: "#fff",
    marginTop: 10,
    fontSize: 18,
    fontWeight: 'bold'
  },
  welcomeContainer: {
    flex: 1,
    backgroundColor: "#B62A2B",
    alignItems: "center",
    justifyContent: "center",
    padding: 20,
  },
  welcomeLogo: {
    width: 250,
    height: 100,
    resizeMode: "contain",
    marginBottom: 20,
  },
  welcomeTitle: {
    fontSize: 28,
    fontWeight: "bold",
    color: "white",
    marginBottom: 40,
    textAlign: "center",
  },
  startButton: {
    backgroundColor: "transparent",
    borderWidth: 2,
    borderColor: "white",
    borderRadius: 30,
    paddingVertical: 15,
    paddingHorizontal: 40,
    shadowColor: "rgba(0,0,0,0.5)",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.8,
    shadowRadius: 5,
    elevation: 8,
  },
  startButtonText: {
    fontSize: 20,
    fontWeight: "bold",
    color: "white",
    textShadowColor: "rgba(0,0,0,0.7)",
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 2,
  },
  pokedexShell: {
    flex: 1,
    width: "100%",
    backgroundColor: "#B62A2B",
    padding: 20,
    paddingTop: 50, // Aumenta o padding superior para a área do notch
  },
  topDetails: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-start",
    paddingHorizontal: 15,
    paddingTop: 10,
  },
  sensorContainer: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: "white",
    borderWidth: 2,
    borderColor: "black",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 10,
    shadowColor: "black",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 5,
  },
  sensorOuter: {
    width: "80%",
    height: "80%",
    borderRadius: 50,
    backgroundColor: "#5BA7F5",
    borderWidth: 2,
    borderColor: "black",
  },
  sensorInner: {
    width: "40%",
    height: "40%",
    borderRadius: 50,
    backgroundColor: "rgba(255,255,255,0.4)",
    position: "absolute",
    top: "15%",
    left: "15%",
  },
  lightsContainer: {
    flexDirection: "row",
    alignItems: "center",
  },
  light: {
    width: 15,
    height: 15,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "black",
    marginHorizontal: 3,
    shadowColor: "#000",
    shadowOffset: { width: 1, height: 1 },
    shadowOpacity: 0.3,
    shadowRadius: 2,
    elevation: 3,
  },
  greenLight: { backgroundColor: "#4CAF50" },
  yellowLight: { backgroundColor: "#FFEB3B" },
  redLight: { backgroundColor: "#F44336" },
  dividerLine: {
    width: "100%",
    height: 3,
    backgroundColor: "white",
    marginTop: 10,
  },
  screenFrame: {
    flex: 1, // Faz o frame da tela ocupar o espaço restante
    width: "95%", // Aumenta um pouco a largura
    backgroundColor: "#2a75bb",
    borderWidth: 2,
    borderColor: "black",
    borderRadius: 15,
    padding: 5,
    alignSelf: "center",
    marginTop: 15,
    marginBottom: 10,
  },
  screen: {
    flex: 1,
    backgroundColor: "#333",
    borderRadius: 10, // Bordas mais suaves
    overflow: "hidden",
  },
  listContainer: {
    flex: 1,
    padding: 10,
  },
  searchInput: {
    backgroundColor: "#444",
    color: "#fff",
    height: 35,
    borderRadius: 5,
    paddingHorizontal: 10,
    marginBottom: 10,
    fontSize: 14,
    borderWidth: 1,
    borderColor: "#555",
  },
  list: {
    paddingBottom: 10,
  },
  pokemonCard: {
    backgroundColor: "#333",
    borderRadius: 8,
    padding: 10,
    margin: 5,
    alignItems: "center",
    flex: 1,
    maxWidth: "45%",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 5,
  },
  pokemonImage: {
    width: 60,
    height: 60,
  },
  pokemonName: {
    marginTop: 5,
    fontSize: 10,
    fontWeight: "bold",
    color: "white",
    textAlign: "center",
  },
  emptyListMessage: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyListText: {
    color: '#fff',
    fontSize: 16,
    textAlign: 'center',
  },
  detailsContainer: {
    alignItems: "center",
    justifyContent: "flex-start", // Alinha ao topo
    padding: 10,
  },
  detailsCard: {
    backgroundColor: "#333",
    borderRadius: 12,
    padding: 15,
    alignItems: "center",
    width: "100%",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 4.65,
    elevation: 8,
    position: "relative",
  },
  detailsImage: {
    width: 150,
    height: 150,
    marginBottom: 10,
  },
  detailsName: {
    fontSize: 24,
    fontWeight: "bold",
    color: "#B62A2B",
    textAlign: "center",
    marginBottom: 10,
  },
  favoriteButton: {
    position: "absolute",
    top: 10,
    right: 10,
    padding: 5,
    backgroundColor: "rgba(255, 255, 255, 0.5)",
    borderRadius: 15,
  },
  favoriteText: {
    fontSize: 24,
    color: "#FFD700",
  },
  typeContainer: {
    flexDirection: "row",
    marginBottom: 10,
    justifyContent: "center",
  },
  typeBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    marginHorizontal: 3,
  },
  typeText: {
    color: "white",
    fontSize: 12,
    fontWeight: "bold",
  },
  infoContainer: {
    alignItems: "center",
    width: "100%",
  },
  infoText: {
    fontSize: 14,
    color: "white",
    marginVertical: 2,
  },
  infoLabel: {
    fontWeight: "bold",
  },
  evolutionContainer: {
    marginTop: 20,
    backgroundColor: "#444",
    borderRadius: 12,
    padding: 15,
    width: "100%",
    alignItems: "center",
  },
  evolutionTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: "white",
    marginBottom: 10,
  },
  evolutionList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
  },
  evolutionItem: {
    alignItems: "center",
    marginHorizontal: 10,
    marginBottom: 10,
  },
  evolutionImage: {
    width: 80,
    height: 80,
  },
  evolutionName: {
    color: "white",
    marginTop: 5,
    fontSize: 12,
    fontWeight: "bold",
  },
  evolutionCard: {
    backgroundColor: '#333',
    borderRadius: 8,
    padding: 10,
    alignItems: 'center',
    shadowColor: "black",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 5,
  },
  bottomBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingBottom: 20, // Garante espaço na parte inferior
    marginTop: 'auto', // Empurra a barra para o fundo
  },
  leftButtonsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  rightButtonsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  blueButton: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: "#1E90FF",
    borderWidth: 2,
    borderColor: "black",
    shadowColor: "black",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.3,
    shadowRadius: 3,
    elevation: 5,
    justifyContent: 'center',
    alignItems: 'center',
  },
  greenButton: {
    width: 60,
    height: 25,
    backgroundColor: "#32CD32",
    borderWidth: 2,
    borderColor: "black",
    borderRadius: 12.5,
    marginLeft: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  dpadContainer: {
    position: 'relative',
    width: 80, // Aumentei um pouco para acomodar melhor o novo design
    height: 80,
    marginLeft: 10,
  },
  dpadButton: {
    position: 'absolute',
    backgroundColor: '#333',
    borderColor: 'black',
    borderWidth: 1,
    shadowColor: "black",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 2,
    elevation: 4,
  },
  dpadUp: {
    height: '40%',
    width: '34%',
    top: 0,
    left: '33%',
    borderTopLeftRadius: 8,
    borderTopRightRadius: 8,
  },
  dpadDown: {
    height: '40%',
    width: '34%',
    bottom: 0,
    left: '33%',
    borderBottomLeftRadius: 8,
    borderBottomRightRadius: 8,
  },
  dpadLeft: {
    width: '40%',
    height: '34%',
    left: 0,
    top: '33%',
    borderTopLeftRadius: 8,
    borderBottomLeftRadius: 8,
  },
  dpadRight: {
    width: '40%',
    height: '34%',
    right: 0,
    top: '33%',
    borderTopRightRadius: 8,
    borderBottomRightRadius: 8,
  },
  dpadCenter: {
    width: '34%',
    height: '34%',
    top: '33%',
    left: '33%',
  },
  favoritesButton: {
    backgroundColor: "#FFEB3B",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: "black",
    shadowColor: "black",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.3,
    shadowRadius: 3,
    elevation: 5,
    marginLeft: 10,
  },
  favoritesButtonText: {
    fontWeight: 'bold',
    color: 'white',
  },
});

