module.exports = {
  token: process.env.DISCORD_TOKEN,

  prefix: ".",

  express: {
    enabled: true,
    port: 5000
  },

  lavalink: {
    nodes: [
      {
        name: "Main",
        host: "lavalinkv4.serenetia.com",
        port: 80,
        password: "https://seretia.link/discord",
        secure: false
      }
    ]
  }
};
