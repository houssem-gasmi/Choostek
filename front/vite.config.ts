import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Configure Vite with React's JSX and fast-refresh support.
export default defineConfig({ plugins: [react()] });
