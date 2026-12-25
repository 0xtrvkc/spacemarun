/// <reference types="vite/client" />
declare module "*.mp3?inline" { const uri: string; export default uri; }
declare module "*.webp?inline" { const uri: string; export default uri; }
declare module '*.bin?url&inline' { const uri: string; export default uri; }
