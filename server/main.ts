import { startServer } from './hub';

const port = Number(process.env.PORT) || 8787;
startServer(port).then((server) => console.log(`Myth Karts race server on port ${server.port}`));
