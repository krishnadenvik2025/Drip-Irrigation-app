import React, {useEffect, useState} from 'react';
import {
  View,
  Text,
  StyleSheet,
  ActivityIndicator,
  TouchableOpacity,
} from 'react-native';

type Props = {
  gatewayId: string;
  onNavigate: (screen: 'home' | 'schedule') => void;
};

const API_URL = 'http://65.2.113.241';

export default function HomeScreen({
  gatewayId,
  onNavigate,
}: Props) {
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState({
    tank_low: 0,
    tank_high: 0,
    irrigation_status: 0,
    pump_status: 0,
  });

  const fetchStatus = async () => {
    try {
      const response = await fetch(
        `${API_URL}/schedule/${gatewayId}/status`,
      );

      const data = await response.json();

      setStatus(data.payload);
    } catch (error) {
      console.log(error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStatus();

    const interval = setInterval(fetchStatus, 10000);

    return () => clearInterval(interval);
  }, []);

  if (loading) {
    return (
      <View style={styles.loader}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Text style={styles.heading}>
        Irrigation Dashboard
      </Text>

      <View style={styles.grid}>
        <View style={styles.card}>
          <Text style={styles.label}>Tank Low</Text>
          <Text style={styles.value}>
            {status.tank_low ? 'ON' : 'OFF'}
          </Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.label}>Tank High</Text>
          <Text style={styles.value}>
            {status.tank_high ? 'ON' : 'OFF'}
          </Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.label}>Pump Status</Text>
          <Text style={styles.value}>
            {status.pump_status ? 'ON' : 'OFF'}
          </Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.label}>
            Irrigation Status
          </Text>
          <Text style={styles.value}>
            {status.irrigation_status
              ? 'RUNNING'
              : 'STOPPED'}
          </Text>
        </View>
      </View>

      <View style={styles.bottomBar}>
        <TouchableOpacity
          style={styles.navButton}
          onPress={() => onNavigate('home')}>
          <Text style={styles.activeNav}>Home</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.navButton}
          onPress={() => onNavigate('schedule')}>
          <Text style={styles.navText}>Schedule</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F7FA',
    padding: 20,
  },
  loader: {
    flex: 1,
    justifyContent: 'center',
  },
  heading: {
    fontSize: 24,
    fontWeight: '700',
    marginTop: 20,
    marginBottom: 20,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  card: {
    width: '48%',
    backgroundColor: '#FFF',
    borderRadius: 12,
    padding: 20,
    marginBottom: 15,
    elevation: 3,
  },
  label: {
    fontSize: 14,
    color: '#666',
  },
  value: {
    fontSize: 22,
    fontWeight: 'bold',
    marginTop: 10,
  },
  bottomBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 70,
    backgroundColor: '#FFF',
    flexDirection: 'row',
    borderTopWidth: 1,
    borderColor: '#E5E5E5',
  },
  navButton: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  activeNav: {
    fontSize: 16,
    fontWeight: '700',
    color: '#2563EB',
  },
  navText: {
    fontSize: 16,
    color: '#666',
  },
});