const bcrypt = require("bcryptjs")
const mongoose = require("mongoose")
const { MongoMemoryServer } = require("mongodb-memory-server")
const request = require("supertest")
const app = require("../src/app")
const userModel = require("../src/models/user.model")

let mongoServer

beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create({ binary: { version: "7.0.14" } })
    await mongoose.connect(mongoServer.getUri())
    await userModel.init()
}, 60000)

afterAll(async () => {
    await mongoose.disconnect()
    await mongoServer.stop()
})

beforeEach(async () => {
    await userModel.deleteMany({})
})

describe("POST /auth/register", () => {
    const registration = {
        username: "testuser",
        email: "test@example.com",
        password: "pass1234",
        fullName: {
            firstName: "Test",
            lastName: "User",
        },
    }

    it("creates a user with a hashed password", async () => {
        const response = await request(app)
            .post("/auth/register")
            .send(registration)

        expect(response.status).toBe(201)
        expect(response.body.user).toMatchObject({
            username: registration.username,
            email: registration.email,
            fullName: registration.fullName,
            role: "user",
        })
        expect(response.body.user.password).toBeUndefined()

        const savedUser = await userModel.findOne({ email: registration.email }).select("+password")
        expect(savedUser).not.toBeNull()
        expect(savedUser.password).not.toBe(registration.password)
        expect(await bcrypt.compare(registration.password, savedUser.password)).toBe(true)
    })

    it("rejects requests with missing registration fields", async () => {
        const response = await request(app)
            .post("/auth/register")
            .send({ username: registration.username })

        expect(response.status).toBe(400)
        expect(response.body.message).toBe("All registration fields are required")
    })

    it("rejects a duplicate username or email", async () => {
        await userModel.create({
            ...registration,
            password: "already-hashed",
        })

        const response = await request(app)
            .post("/auth/register")
            .send(registration)

        expect(response.status).toBe(409)
        expect(response.body.message).toBe("Username or email already exists")
    })
})
