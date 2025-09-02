import React, { useEffect, useState, useRef } from "react";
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
} from "react-native";
import { StatusBar } from "expo-status-bar";
import AsyncStorage from "@react-native-async-storage/async-storage";

// Componente para exibir os detalhes de um Pokémon
const PokemonDetails = ({ pokemon, onSelectPokemon, isFavorite, onToggleFavorite }) => {
  const [evolutionChain, setEvolutionChain] = useState([]);
  const [evolutionLoading, setEvolutionLoading] = useState(true);

  const typeColors = {
    normal: "#A8A77A", fire: "#EE8130", water: "#6390F0",
    electric: "#F7D02C", grass: "#7AC74C", ice: "#96D9D6",
    fighting: "#C22E28", poison: "#A33EA1", ground: "#E2BF65",
    flying: "#A98FF3", psychic: "#F95587", bug: "#A6B91A",
    rock: "#B6A136", ghost: "#735797", dragon: "#6F35FC",
    steel: "#B7B7CE", dark: "#705746", fairy: "#D685AD",
  };

  const playPokemonCry = (cryUrl) => {
    if (cryUrl) {
      const cryAudio = new Audio(cryUrl);
      cryAudio.play().catch((err) => console.log("Autoplay blocked:", err));
    }
  };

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

  useEffect(() => {
    playPokemonCry(pokemon.cries?.latest);
    setEvolutionLoading(true);
    fetchEvolutionChain(pokemon.species.url);
  }, [pokemon.cries?.latest, pokemon.species.url]);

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

// Componente de animação da Pokébola
const PokeballAnimation = () => {
  const spinValue = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.loop(
      Animated.timing(spinValue, {
        toValue: 1,
        duration: 1500,
        useNativeDriver: true,
      })
    ).start();
  }, [spinValue]);

  const spin = spinValue.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  return (
    <View style={styles.pokeballAnimContainer}>
      <Animated.Image
        source={{ uri: "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/items/poke-ball.png" }}
        style={[styles.pokeballImage, { transform: [{ rotate: spin }] }]}
      />
    </View>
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

  // Função para salvar favoritos no AsyncStorage
  const saveFavorites = async (favorites) => {
    try {
      await AsyncStorage.setItem("favoritePokemons", JSON.stringify(favorites));
    } catch (e) {
      console.error("Erro ao salvar favoritos:", e);
    }
  };

  // Função para carregar favoritos do AsyncStorage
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

  // Renderiza a animação após o clique
  if (isAnimating) {
    return (
      <View style={styles.pokeballLoadingContainer}>
        <PokeballAnimation />
        <Text style={styles.loadingText}>Sincronizando Pokédex...</Text>
      </View>
    );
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
          onPress={() => {
            setIsAnimating(true);
            setTimeout(() => {
              setIsWelcomeScreenVisible(false);
              setIsAnimating(false);
            }, 2000); // 2 segundos para a animação
          }}
        >
          <Text style={styles.startButtonText}>Começar</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (loading) {
    return (
      <View style={styles.pokeballLoadingContainer}>
        <PokeballAnimation />
        <Text style={styles.loadingText}>Iniciando o sistema...</Text>
      </View>
    );
  }

  return (
    <View style={styles.appContainer}>
      <StatusBar style="light" />
      {/* Estrutura principal da Pokédex (Visual) */}
      <View style={styles.pokedexShell}>
        {/* Detalhes superiores */}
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

        {/* Linha divisória */}
        <View style={styles.dividerLine} />

        {/* Estrutura da tela */}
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
              <View>
                <svg
                  width="30"
                  height="30"
                  viewBox="0 0 24 24"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                >
                  <path
                    d="M10 20V14H14V20H19V12H22L12 3L2 12H5V20H10Z"
                    fill="white"
                  />
                </svg>
              </View>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={handleGoBack}
              style={styles.greenButton}
            >
              <View>
                <svg
                  width="24"
                  height="24"
                  viewBox="0 0 24 24"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                >
                  <path
                    d="M19 12H5M5 12L12 19M5 12L12 5"
                    stroke="white"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </View>
            </TouchableOpacity>
             <TouchableOpacity 
              onPress={() => setShowingFavorites(!showingFavorites)} 
              style={styles.favoritesButton}
            >
              <Text style={styles.favoritesButtonText}>{showingFavorites ? "Todos" : "⭐"}</Text>
            </TouchableOpacity>
          </View>
          <View style={styles.rightButtonsContainer}>
            <View style={styles.dpadContainer}>
              <View style={[styles.dpad, styles.dpadHorizontal]} />
              <View style={[styles.dpad, styles.dpadVertical]} />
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
    backgroundColor: "#2a75bb",
    alignItems: "center",
    justifyContent: "center",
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
    marginBottom: 20,
    resizeMode: 'contain',
  },
  pokeballAnimContainer: {
    width: 150,
    height: 150,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingText: {
    color: "#fff",
    marginTop: 10,
    fontSize: 18,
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
  // Estrutura do corpo da Pokédex
  pokedexShell: {
    width: "103%",
    aspectRatio: 1 / 1.7,
    backgroundColor: "#B62A2B",
    borderRadius: 30,
    borderWidth: 2,
    borderColor: "black",
    padding: 20,
    shadowColor: "black",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.5,
    shadowRadius: 10,
    elevation: 20,
    position: "relative",
    overflow: "hidden", // Para esconder elementos que saem do contorno
  },
  // Topo da Pokédex com sensor e luzes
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
  // Linha branca divisória
  dividerLine: {
    width: "100%",
    height: 3,
    backgroundColor: "white",
    marginTop: 10,
  },
  // Frame da tela
  screenFrame: {
    width: "90%",
    height: "65%", // Aumentei a altura da tela
    backgroundColor: "#2a75bb", // Alterei a cor para combinar com o fundo
    borderWidth: 2,
    borderColor: "black",
    borderBottomLeftRadius: 15,
    borderBottomRightRadius: 15,
    borderTopLeftRadius: 5,
    borderTopRightRadius: 5,
    padding: 5,
    alignSelf: "center",
    marginTop: 15,
  },
  screen: {
    flex: 1,
    backgroundColor: "#333", // A tela agora é escura novamente
    borderRadius: 5,
    overflow: "hidden",
  },
  // Estilo da lista de Pokémon dentro da tela
  listContainer: {
    flex: 1,
    padding: 10,
  },
  searchInput: {
    backgroundColor: "#444", // Fundo da barra de busca escuro
    color: "#fff", // Texto da busca branco
    height: 35,
    borderRadius: 5,
    paddingHorizontal: 10,
    marginBottom: 10,
    fontSize: 14,
    borderWidth: 1,
    borderColor: "#555",
  },
  list: {
    justifyContent: "center",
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
    color: "white", // Cor da fonte agora é branca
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
  // Estilo da tela de detalhes do Pokémon
  detailsContainer: {
    alignItems: "center",
    justifyContent: "center",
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
  // Container da evolução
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
    flexDirection: "row",
    justifyContent: "center",
    flexWrap: "wrap",
  },
  evolutionItem: {
    alignItems: "center",
    marginHorizontal: 10,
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
  // Área de controle na parte inferior
  bottomBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    marginTop: 20,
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
    width: 70,
    height: 70,
    marginLeft: 10,
  },
  dpad: {
    position: 'absolute',
    backgroundColor: '#333',
    borderColor: 'black',
    borderWidth: 1,
    shadowColor: "black",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.3,
    shadowRadius: 3,
    elevation: 5,
  },
  dpadHorizontal: {
    width: '100%',
    height: 20,
    top: '50%',
    left: 0,
    marginTop: -10,
  },
  dpadVertical: {
    height: '100%',
    width: 20,
    left: '50%',
    top: 0,
    marginLeft: -10,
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
