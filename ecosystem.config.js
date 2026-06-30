module.exports = {
    apps: [
        {
            name: "lan-video-api",
            cwd: "./apps/api",
            script: "dist/index.js",
            env: {
                NODE_ENV: "production",
                PORT: 4000,
                // Define explicitamente o caminho da rede para o PM2
                // Usando escape Unicode para 'Administração' para evitar problemas de encoding
                MEDIA_ROOT: "G:\\Administra\u00E7\u00E3o\\Videos"
            }
        },
        {
            name: "lan-video-web",
            cwd: "./apps/web",
            script: "../../node_modules/next/dist/bin/next",
            args: "start",
            env: {
                NODE_ENV: "production",
                PORT: 3000
            }
        }
    ]
};
