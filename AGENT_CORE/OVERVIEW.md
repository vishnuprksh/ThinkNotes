# ThinkNotes - Project Overview

## Project Description
ThinkNotes is a multi-platform note-taking and brainstorming application. It appears to be a hybrid project combining a Flutter mobile/desktop application with a React-based web interface and Firebase backend services.

### Mobile UI Optimization (2026-04-01)
- **Home Page**: Reduced session card height and added a horizontal layout for mobile to accommodate 2-3x more items on screen.
- **Chat Interface**: Replaced the toggle mechanism with a persistent navbar (Preview, Chat, Plan) for seamless switching between document view, chat, and extras.

## Architecture
- **Web Interface**: React-based frontend located in `web/` using Vite.
- **Mobile/Desktop**: Flutter application (supporting Android, iOS, Linux, MacOS, Windows).
- **Backend**: Firebase suite (Firestore, Auth, Storage, Functions).
- **Shared Logic**: TypeScript-based services and types located in `shared/`.

## Key Components
- **Auth**: Firebase Authentication integrated across platforms.
- **Storage**: Firebase Storage for file management.
- **Database**: Firestore for real-time data syncing.
- **Brainstorming**: "BrainstormBoard" components in the web interface suggest visual collaboration features.

## Project Structure
- `android/`, `ios/`, `linux/`, `macos/`, `windows/`: Flutter platform-specific code.
- `web/`: React frontend source.
- `shared/`: Common TypeScript code shared between web and functions.
- `functions/`: Firebase Cloud Functions.
- `react-files/`: Potentially legacy or specific React assets.
- `AGENT_CORE/`: Agent state, tasks, and memory management.
  - [OVERVIEW.md](OVERVIEW.md)
  - [MEMORIES.md](MEMORIES.md)
  - [TASKS.md](TASKS.md)

## Development
- **Web Interface**: `http://localhost:3000/` (Vite)

---
*Created on 2026-04-01*
