
import 'package:firebase_core/firebase_core.dart';
import 'package:cloud_firestore/cloud_firestore.dart';
import 'lib/config/app_config.dart';

// To run this, you'll need dartz or a similar command line tool, 
// but since this is a Flutter project, we'll use a temporary main method 
// or you can add this to your main.dart temporarily.

void main() async {
  // Use the same Firebase config as your Flutter App
  // Note: This script is intended to be pasted into a separate file for debugging
  // or added temporarily to your lib/main.dart.
  
  print('--- Debugging Firestore Sessions ---');
  final String userId = 'rUslLT42eCcTX86NElny08ik9pT2';
  
  try {
    final firestore = FirebaseFirestore.instance;
    
    print('Checking path: users/$userId/sessions');
    
    final snapshot = await firestore
        .collection('users')
        .doc(userId)
        .collection('sessions')
        .get();
        
    print('Found ${snapshot.docs.length} sessions.');
    
    for (var doc in snapshot.docs) {
      final data = doc.data();
      print('--- Session ID: ${doc.id} ---');
      print('Title: ${data['title']}');
      print('UpdatedAt: ${data['updatedAt']} (Type: ${data['updatedAt'].runtimeType})');
      print('GroupId: ${data['groupId']}');
      print('PDF FileName: ${data['pdfData']?['fileName']}');
      print('---------------------------');
    }
    
    print('--- Checking Groups ---');
    final groupSnapshot = await firestore
        .collection('users')
        .doc(userId)
        .collection('groups')
        .get();
    print('Found ${groupSnapshot.docs.length} groups.');
    for (var doc in groupSnapshot.docs) {
      print('Group ID: ${doc.id}, Name: ${doc.data()['name']}');
    }

  } catch (e) {
    print('Error: $e');
  }
}
