import 'package:flutter/material.dart';
import 'package:firebase_core/firebase_core.dart';
import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:provider/provider.dart';
import 'config/app_config.dart';
import 'services/auth_service.dart';
import 'types.dart';
import 'screens/auth_screen.dart';
import 'providers/session_provider.dart';
import 'screens/main_screen.dart';
import 'theme.dart';


void main() async {
  WidgetsFlutterBinding.ensureInitialized();
  
  // Initialize Firebase for Web
  await Firebase.initializeApp(
    options: const FirebaseOptions(
      apiKey: AppConfig.firebaseApiKey,
      authDomain: AppConfig.firebaseAuthDomain,
      projectId: AppConfig.firebaseProjectId,
      storageBucket: AppConfig.firebaseStorageBucket,
      messagingSenderId: AppConfig.firebaseMessagingSenderId,
      appId: AppConfig.firebaseAppId,
      measurementId: AppConfig.firebaseMeasurementId,
    ),
  );
  
  runApp(const MultiProviderApp());
}

class MultiProviderApp extends StatelessWidget {
  const MultiProviderApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MultiProvider(
      providers: [
        Provider<AuthService>(create: (_) => AuthService()),
        StreamProvider<User?>(
          create: (context) => Provider.of<AuthService>(context, listen: false).userStateStream,
          initialData: null,
          catchError: (context, error) {
            debugPrint('Auth Stream error: $error');
            return null;
          },
        ),
        ChangeNotifierProxyProvider<User?, SessionProvider>(
          create: (context) => SessionProvider(user: Provider.of<User?>(context, listen: false)),
          update: (context, user, previous) => (previous ?? SessionProvider(user: user))..updateUser(user),
        ),
      ],
      child: const HelloWorldApp(),
    );
  }
}

class HelloWorldApp extends StatelessWidget {
  const HelloWorldApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'ThinkNotes Flutter',
      theme: AppTheme.lightTheme,
      darkTheme: AppTheme.darkTheme,
      themeMode: ThemeMode.dark,
      debugShowCheckedModeBanner: false,
      home: const AuthWrapper(),
    );
  }
}

class AuthWrapper extends StatelessWidget {
  const AuthWrapper({super.key});

  @override
  Widget build(BuildContext context) {
    // Listen to current user state
    final user = Provider.of<User?>(context);

    if (user == null) {
      // Not authenticated
      return const AuthScreen();
    } else {
      // Authenticated - Go to Workspace
      return const MainScreen();
    }
  }
}

