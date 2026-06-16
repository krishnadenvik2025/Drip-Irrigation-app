import React, {useState} from 'react';
import {View, Text, TextInput, TouchableOpacity, StyleSheet, 
  ImageBackground, ActivityIndicator, Alert} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import {BlurView} from '@react-native-community/blur';
import Icon from 'react-native-vector-icons/Ionicons';

const API_BASE_URL = 'http://65.2.113.241';

type Props = {
  onLoginSuccess: (user: any) => void;
};

const LoginScreen = ({onLoginSuccess}: Props) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const handleLogin = async () => {
    if (!username.trim() || !password.trim()) {
      Alert.alert('Validation', 'Enter username and password');
      return;
    }

    try {
      setLoading(true);

      const response = await fetch(
        `${API_BASE_URL}/schedule/api/authentication`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            username,
            password,
          }),
        },
      );

      const result = await response.json();

      if (response.ok && result.status) {
        onLoginSuccess(result.user);
      } else {
        Alert.alert('Login Failed', result.message);
      }
    } catch (error) {
      Alert.alert('Error', 'Unable to connect to server');
    } finally {
      setLoading(false);
    }
  };

  return (
    <ImageBackground
      source={require('../assets/farm-bg.jpg')}
      style={styles.background}
      resizeMode="cover">

      <View style={styles.overlay}>

        <BlurView
          style={styles.card}
          blurType="light"
          blurAmount={18}
          reducedTransparencyFallbackColor="rgba(255,255,255,0.2)">

          <View style={styles.logoContainer}>
            <Icon
              name="leaf-outline"
              size={42}
              color="#fff"
            />

            <Text style={styles.brand}>
              FarmSensAI
            </Text>
          </View>

          <Text style={styles.loginTitle}>Login</Text>

          <Text style={styles.subtitle}>
            Sign in to manage irrigation.
          </Text>

          <TextInput
            placeholder="Username"
            placeholderTextColor="rgba(255,255,255,0.8)"
            style={styles.input}
            value={username}
            onChangeText={setUsername}
          />

          <TextInput
            placeholder="Password"
            placeholderTextColor="rgba(255,255,255,0.8)"
            secureTextEntry
            style={styles.input}
            value={password}
            onChangeText={setPassword}
          />

          <View style={styles.loginRow}>
            <TouchableOpacity
              style={styles.loginButtonContainer}
              onPress={handleLogin}
              disabled={loading}>

              <LinearGradient
                colors={['#0619FF', '#143CFF']}
                style={styles.loginButton}>

                {loading ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.loginText}>
                    LOGIN
                  </Text>
                )}
              </LinearGradient>
            </TouchableOpacity>

            <TouchableOpacity style={styles.scanButton}>
              <Icon
                name="scan-outline"
                size={34}
                color="#fff"
              />
            </TouchableOpacity>
          </View>

          <TouchableOpacity>
            <Text style={styles.link}>
              Forgot Password?
            </Text>
          </TouchableOpacity>

          <TouchableOpacity>
            <Text style={styles.link}>
              Create Account
            </Text>
          </TouchableOpacity>

        </BlurView>

      </View>

    </ImageBackground>
  );
};

const styles = StyleSheet.create({
  background: {
    flex: 1,
  },

  overlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 25,
  },

  card: {
    width: '95%',
    paddingVertical: 35,
    paddingHorizontal: 22,
    borderRadius: 25,
    overflow: 'hidden',
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.35)',
  },

  logoContainer: {
    alignItems: 'center',
    marginBottom: 15,
  },

  brand: {
    color: '#fff',
    fontSize: 38,
    fontWeight: '700',
    marginTop: 10,
  },

  loginTitle: {
    color: '#fff',
    fontSize: 28,
    fontWeight: '700',
    textAlign: 'center',
  },

  subtitle: {
    color: 'rgba(255,255,255,0.9)',
    fontSize: 18,
    textAlign: 'center',
    marginTop: 8,
    marginBottom: 28,
  },

  input: {
    height: 58,
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.8)',
    borderRadius: 12,
    color: '#fff',
    fontSize: 18,
    paddingHorizontal: 18,
    marginBottom: 16,
    backgroundColor: 'rgba(255,255,255,0.08)',
  },

  loginRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 10,
    marginBottom: 25,
  },

  loginButtonContainer: {
    flex: 1,
  },

  loginButton: {
    height: 58,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 6,
  },

  loginText: {
    color: '#fff',
    fontSize: 22,
    fontWeight: '700',
  },

  scanButton: {
    marginLeft: 15,
  },

  link: {
    textAlign: 'center',
    color: '#fff',
    fontSize: 20,
    textDecorationLine: 'underline',
    marginTop: 18,
  },
});

export default LoginScreen;