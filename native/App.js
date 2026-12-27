import React from 'react';
import { Text, View, StyleSheet } from 'react-native';
export default function App(){return <View style={styles.root}><Text style={styles.title}>Charadas Express</Text></View>}
const styles=StyleSheet.create({root:{flex:1,alignItems:'center',justifyContent:'center',backgroundColor:'#14152B'},title:{color:'#FFCF71',fontSize:32,fontWeight:'800'}});
