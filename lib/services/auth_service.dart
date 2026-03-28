import 'package:firebase_auth/firebase_auth.dart' as auth;
import '../types.dart';

class AuthService {
  final auth.FirebaseAuth _firebaseAuth = auth.FirebaseAuth.instance;

  Future<User> signInWithEmail(String email, String password) async {
    final cred = await _firebaseAuth.signInWithEmailAndPassword(
        email: email, password: password);
    return User(
      id: cred.user!.uid,
      name: cred.user!.displayName ?? 'User',
      email: cred.user!.email ?? email,
    );
  }

  Future<User> signUpWithEmail(String name, String email, String password) async {
    final cred = await _firebaseAuth.createUserWithEmailAndPassword(
        email: email, password: password);
    await cred.user!.updateDisplayName(name);
    return User(
      id: cred.user!.uid,
      name: name,
      email: cred.user!.email ?? email,
    );
  }

  Future<void> logout() async {
    await _firebaseAuth.signOut();
  }

  Stream<User?> get userStateStream {
    return _firebaseAuth.authStateChanges().map((firebaseUser) {
      if (firebaseUser == null) return null;
      return User(
        id: firebaseUser.uid,
        name: firebaseUser.displayName ?? 'User',
        email: firebaseUser.email ?? '',
      );
    });
  }

  User? getCurrentUser() {
    final firebaseUser = _firebaseAuth.currentUser;
    if (firebaseUser == null) return null;
    return User(
      id: firebaseUser.uid,
      name: firebaseUser.displayName ?? 'User',
      email: firebaseUser.email ?? '',
    );
  }
}

final authService = AuthService();
