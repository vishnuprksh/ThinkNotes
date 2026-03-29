import 'package:flutter/material.dart';
import '../services/auth_service.dart';
import '../types.dart';
import '../theme.dart';

class AuthModal extends StatefulWidget {
  final bool isOpen;
  final VoidCallback onClose;
  final Function(User) onLoginSuccess;
  final String? message;
  final bool required;

  const AuthModal({
    super.key,
    required this.isOpen,
    required this.onClose,
    required this.onLoginSuccess,
    this.message,
    this.required = false,
  });

  @override
  State<AuthModal> createState() => _AuthModalState();
}

class _AuthModalState extends State<AuthModal> {
  bool isLogin = true;
  String name = '';
  String email = '';
  String password = '';
  String error = '';
  bool loading = false;

  void handleSubmit() async {
    if (email.isEmpty || password.isEmpty) {
      setState(() => error = "Email and Password are required");
      return;
    }
    if (!isLogin && name.isEmpty) {
      setState(() => error = "Name is required");
      return;
    }

    setState(() {
      error = '';
      loading = true;
    });

    try {
      User user;
      if (isLogin) {
        user = await authService.signInWithEmail(email, password);
      } else {
        user = await authService.signUpWithEmail(name, email, password);
      }
      widget.onLoginSuccess(user);
      if (!widget.required) {
        widget.onClose();
      }
    } catch (err) {
      setState(() => error = err.toString());
    } finally {
      if (mounted) setState(() => loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    if (!widget.isOpen) return const SizedBox.shrink();

    final Color cardColor = context.appColors.zinc900;
    final Color borderColor = context.appColors.zinc800;
    final Color inputBg = context.appColors.zinc800;

    return Material(
      color: Colors.transparent,
      child: Stack(
        children: [
          // Background Gradient (from-zinc-950 via-zinc-900 to-zinc-800)
          Container(
            decoration: BoxDecoration(
              gradient: LinearGradient(
                begin: Alignment.topLeft,
                end: Alignment.bottomRight,
                colors: [
                  context.appColors.zinc950,
                  context.appColors.zinc900,
                  context.appColors.zinc800,
                ],
              ),
            ),
          ),
          
          Center(
            child: SingleChildScrollView(
              padding: const EdgeInsets.all(16),
              child: ConstrainedBox(
                constraints: const BoxConstraints(maxWidth: 448), // max-w-md
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    // Header
                    Row(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        Container(
                          width: 40,
                          height: 40,
                          decoration: BoxDecoration(
                            borderRadius: BorderRadius.circular(12),
                            image: const DecorationImage(
                              image: AssetImage('assets/icon.png'),
                              fit: BoxFit.cover,
                            ),
                          ),
                        ),
                        const SizedBox(width: 12),
                        Text(
                          "ThinkNotes",
                          style: TextStyle(
                            fontSize: 24,
                            fontWeight: FontWeight.bold,
                            color: context.appColors.brandTeal,
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 24),
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
                      decoration: BoxDecoration(
                        color: Theme.of(context).colorScheme.primary.withValues(alpha: 0.1),
                        borderRadius: BorderRadius.circular(24),
                      ),
                      child: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Icon(Icons.auto_awesome, size: 16, color: Theme.of(context).colorScheme.primary),
                          const SizedBox(width: 8),
                          Text(
                            "AI-Powered Research Workspace",
                            style: TextStyle(
                              fontSize: 14,
                              fontWeight: FontWeight.w500,
                              color: Theme.of(context).colorScheme.primary,
                            ),
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(height: 32),
                    
                    // Card
                    Container(
                      decoration: BoxDecoration(
                        color: cardColor,
                        borderRadius: BorderRadius.circular(24),
                        border: Border.all(color: borderColor),
                        boxShadow: [
                          BoxShadow(color: Colors.black.withValues(alpha: 0.5), blurRadius: 24, offset: const Offset(0, 8)),
                        ],
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                          if (widget.message != null && widget.message!.isNotEmpty)
                            Container(
                              padding: const EdgeInsets.all(16),
                              color: borderColor.withValues(alpha: 0.5),
                              child: Row(
                                mainAxisAlignment: MainAxisAlignment.center,
                                children: [
                                  Icon(Icons.info, size: 16, color: Theme.of(context).colorScheme.primary),
                                  const SizedBox(width: 8),
                                  Text(
                                    widget.message!,
                                    style: TextStyle(fontSize: 14, fontWeight: FontWeight.w500, color: context.appColors.brandGrey),
                                  ),
                                ],
                              ),
                            ),
                            
                          // Tab Switcher
                          Padding(
                            padding: const EdgeInsets.fromLTRB(24, 24, 24, 0),
                            child: Container(
                              padding: const EdgeInsets.all(8),
                              decoration: BoxDecoration(color: borderColor.withValues(alpha: 0.5), borderRadius: BorderRadius.circular(16)),
                              child: Row(
                                children: [
                                  Expanded(
                                    child: GestureDetector(
                                      onTap: () => setState(() => isLogin = true),
                                      child: Container(
                                        padding: const EdgeInsets.symmetric(vertical: 12),
                                        decoration: BoxDecoration(
                                          color: isLogin ? borderColor : Colors.transparent,
                                          borderRadius: BorderRadius.circular(12),
                                          border: isLogin ? Border.all(color: Colors.white.withValues(alpha: 0.1)) : null,
                                        ),
                                        alignment: Alignment.center,
                                        child: Text(
                                          "Log In",
                                          style: TextStyle(fontSize: 14, fontWeight: FontWeight.bold, color: isLogin ? Colors.white : context.appColors.brandGrey),
                                        ),
                                      ),
                                    ),
                                  ),
                                  Expanded(
                                    child: GestureDetector(
                                      onTap: () => setState(() => isLogin = false),
                                      child: Container(
                                        padding: const EdgeInsets.symmetric(vertical: 12),
                                        decoration: BoxDecoration(
                                          color: !isLogin ? borderColor : Colors.transparent,
                                          borderRadius: BorderRadius.circular(12),
                                          border: !isLogin ? Border.all(color: Colors.white.withValues(alpha: 0.1)) : null,
                                        ),
                                        alignment: Alignment.center,
                                        child: Text(
                                          "Sign Up",
                                          style: TextStyle(fontSize: 14, fontWeight: FontWeight.bold, color: !isLogin ? Colors.white : context.appColors.brandGrey),
                                        ),
                                      ),
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          ),
                          
                          // Form
                          Padding(
                            padding: const EdgeInsets.all(32),
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.stretch,
                              children: [
                                Text(
                                  isLogin ? "Welcome back" : "Join ThinkNotes",
                                  textAlign: TextAlign.center,
                                  style: const TextStyle(fontSize: 24, fontWeight: FontWeight.bold, color: Colors.white),
                                ),
                                const SizedBox(height: 8),
                                Text(
                                  isLogin ? "Sign in to continue your research journey" : "Create your account to start organizing knowledge",
                                  textAlign: TextAlign.center,
                                  style: TextStyle(fontSize: 14, color: context.appColors.brandGrey),
                                ),
                                const SizedBox(height: 32),
                                
                                  if (!isLogin) ...[
                                  Text("Full Name", style: TextStyle(fontSize: 14, fontWeight: FontWeight.w600, color: context.appColors.brandGrey)),
                                  const SizedBox(height: 8),
                                  TextField(
                                    onChanged: (v) => name = v,
                                    decoration: InputDecoration(
                                      hintText: "Enter your full name",
                                      filled: true,
                                      fillColor: inputBg,
                                      contentPadding: const EdgeInsets.symmetric(horizontal: 20, vertical: 16),
                                      border: OutlineInputBorder(borderRadius: BorderRadius.circular(12), borderSide: BorderSide(color: context.appColors.zinc700)),
                                      enabledBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(12), borderSide: BorderSide(color: context.appColors.zinc700)),
                                      focusedBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(12), borderSide: BorderSide(color: context.appColors.brandPrimary)),
                                      hintStyle: TextStyle(color: context.appColors.brandGrey, fontSize: 14),
                                    ),
                                    style: const TextStyle(color: Colors.white, fontSize: 14),
                                  ),
                                  const SizedBox(height: 24),
                                ],
                                
                                Text("Email Address", style: TextStyle(fontSize: 14, fontWeight: FontWeight.w600, color: context.appColors.brandGrey)),
                                const SizedBox(height: 8),
                                TextField(
                                  onChanged: (v) => email = v,
                                  keyboardType: TextInputType.emailAddress,
                                  decoration: InputDecoration(
                                    hintText: "Enter your email",
                                    filled: true,
                                    fillColor: inputBg,
                                    contentPadding: const EdgeInsets.symmetric(horizontal: 20, vertical: 16),
                                    border: OutlineInputBorder(borderRadius: BorderRadius.circular(12), borderSide: BorderSide(color: context.appColors.zinc700)),
                                    enabledBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(12), borderSide: BorderSide(color: context.appColors.zinc700)),
                                    focusedBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(12), borderSide: BorderSide(color: context.appColors.brandPrimary)),
                                    hintStyle: TextStyle(color: context.appColors.brandGrey, fontSize: 14),
                                  ),
                                  style: const TextStyle(color: Colors.white, fontSize: 14),
                                ),
                                const SizedBox(height: 24),
                                
                                Text("Password", style: TextStyle(fontSize: 14, fontWeight: FontWeight.w600, color: context.appColors.brandGrey)),
                                const SizedBox(height: 8),
                                TextField(
                                  onChanged: (v) => password = v,
                                  obscureText: true,
                                  decoration: InputDecoration(
                                    hintText: "Enter your password",
                                    filled: true,
                                    fillColor: inputBg,
                                    contentPadding: const EdgeInsets.symmetric(horizontal: 20, vertical: 16),
                                    border: OutlineInputBorder(borderRadius: BorderRadius.circular(12), borderSide: const BorderSide(color: Color(0xFF3f3f46))),
                                    enabledBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(12), borderSide: const BorderSide(color: Color(0xFF3f3f46))),
                                    focusedBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(12), borderSide: BorderSide(color: Theme.of(context).colorScheme.primary)),
                                    hintStyle: TextStyle(color: context.appColors.brandGrey, fontSize: 14),
                                  ),
                                  style: const TextStyle(color: Colors.white, fontSize: 14),
                                ),
                                
                                if (error.isNotEmpty) ...[
                                  const SizedBox(height: 24),
                                  Container(
                                    padding: const EdgeInsets.all(16),
                                    decoration: BoxDecoration(
                                      color: context.appColors.darkRed.withValues(alpha: 0.2), 
                                      border: Border.all(color: context.appColors.darkRed.withValues(alpha: 0.3)),
                                      borderRadius: BorderRadius.circular(12),
                                    ),
                                    child: Row(
                                      crossAxisAlignment: CrossAxisAlignment.start,
                                      children: [
                                        Icon(Icons.error_outline, color: context.appColors.darkRed, size: 20),
                                        const SizedBox(width: 12),
                                        Expanded(child: Text(error, style: TextStyle(color: context.appColors.darkRed, fontSize: 14, fontWeight: FontWeight.w500))),
                                      ],
                                    ),
                                  ),
                                ],
                                
                                const SizedBox(height: 32),
                                
                                ElevatedButton(
                                  onPressed: loading ? null : handleSubmit,
                                  style: ElevatedButton.styleFrom(
                                    backgroundColor: context.appColors.brandPrimary,
                                    foregroundColor: Colors.white,
                                    disabledBackgroundColor: context.appColors.brandPrimary.withValues(alpha: 0.7),
                                    padding: const EdgeInsets.symmetric(vertical: 16),
                                    shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(100)),
                                    elevation: 0,
                                  ),
                                  child: loading 
                                    ? const SizedBox(width: 20, height: 20, child: CircularProgressIndicator(strokeWidth: 2, valueColor: AlwaysStoppedAnimation(Colors.white)))
                                    : Row(
                                        mainAxisAlignment: MainAxisAlignment.center,
                                        children: [
                                          Text(isLogin ? "Sign In" : "Create Account", style: const TextStyle(fontSize: 16, fontWeight: FontWeight.bold)),
                                          const SizedBox(width: 12),
                                          const Icon(Icons.arrow_forward, size: 20),
                                        ],
                                      ),
                                ),
                                
                                if (!widget.required) ...[
                                  const SizedBox(height: 32),
                                  Center(
                                    child: TextButton(
                                      onPressed: widget.onClose,
                                      style: TextButton.styleFrom(foregroundColor: context.appColors.brandGrey),
                                      child: const Text("Continue without account"),
                                    ),
                                  ),
                                ]
                              ],
                            ),
                          ),
                        ],
                      ),
                    ),
                    
                    const SizedBox(height: 32),
                    Text("Secure authentication powered by Firebase", style: TextStyle(color: context.appColors.brandGrey, fontSize: 12)),
                  ],
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}
