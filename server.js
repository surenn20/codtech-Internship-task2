const express = require("express");
const app = express();
const http = require("http");
const server = http.createServer(app);
const { Server } = require("socket.io");
const io = new Server(server);

app.use(express.static("public")); // Serve index.html and assets from public/

// Rooms: roomName -> array of {id: socket.id, username}
let rooms = {};

io.on("connection", (socket) => {

    // User joins a room
    socket.on("join", ({ username, room }) => {
        socket.username = username;
        socket.room = room;

        // Create room array if doesn't exist
        if (!rooms[room]) rooms[room] = [];

        // Check duplicate username in the room
        const duplicate = rooms[room].some(u => u.username === username);
        if (duplicate) {
            socket.emit("username-error", "Username already taken in this room");
            return;
        }

        // Add user to room
        rooms[room].push({ id: socket.id, username });
        socket.join(room);

        // Notify others
        socket.to(room).emit("user-joined", username);

        // Update user list for everyone in room
        const userList = rooms[room].map(u => u.username);
        io.to(room).emit("update-users", userList);

        console.log(`${username} joined room: ${room}`);
    });

    // Receive chat messages
    socket.on("chat message", (msg) => {
        if (!socket.room) return;
        io.to(socket.room).emit("chat message", {
            username: socket.username,
            text: msg
        });
    });

    // Typing indicator
    socket.on("typing", () => {
        if (!socket.room) return;
        socket.to(socket.room).emit("typing", socket.username);
    });

    // Handle disconnect
    socket.on("disconnect", () => {
        const room = socket.room;
        const username = socket.username;

        if (room && rooms[room]) {
            // Remove user from room
            rooms[room] = rooms[room].filter(u => u.id !== socket.id);

            // Notify remaining users
            socket.to(room).emit("user-left", username);

            // Update online list
            const userList = rooms[room].map(u => u.username);
            io.to(room).emit("update-users", userList);

            // Clean up empty room
            if (rooms[room].length === 0) delete rooms[room];
        }

        console.log(`${username} disconnected`);
    });
});

// Start server
server.listen(3000, () => {
    console.log("Server running at http://localhost:3000");
});