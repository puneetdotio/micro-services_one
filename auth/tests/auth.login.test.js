const bcrypt = require("bcryptjs")
const jwt = require("jsonwebtoken")
const mongoose = require("mongoose")
const { MongoMemoryServer } = require("mongodb-memory-server")
const request = require("supertest")
const app = require("../src/app")
const userModel = require("../src/models/user.model")

let mongoServer
const originalJwtSecret = process.env.JWT_SECRET

beforeAll(async () => {
    process.env.JWT_SECRET = "test-jwt-secret"
    mongoServer = await MongoMemoryServer.create({ binary: { version: "7.0.14" } })
    await mongoose.connect(mongoServer.getUri())
    await userModel.init()
}, 60000)

afterAll(async () => {
    await mongoose.disconnect()
    await mongoServer.stop()

    if (originalJwtSecret === undefined) {
        delete process.env.JWT_SECRET
    } else {
        process.env.JWT_SECRET = originalJwtSecret
    }
})

beforeEach(async () => {
    await userModel.deleteMany({})
})

describe("POST /api/auth/login", () => {
    const credentials = {
        email: "test@example.com",
        password: "pass1234",
    }

    async function createUser() {
        const password = await bcrypt.hash(credentials.password, 10)

        return userModel.create({
            username: "testuser",
            email: credentials.email,
            password,
            fullName: {
                firstName: "Test",
                lastName: "User",
            },
        })
    }

    it("authenticates a user and returns a valid token cookie", async () => {
        const user = await createUser()

        const response = await request(app)
            .post("/api/auth/login")
            .send(credentials)

        expect(response.status).toBe(200)
        expect(response.body.user).toMatchObject({
            username: user.username,
            email: user.email,
            fullName: user.fullName.toObject(),
            role: user.role,
        })
        expect(response.body.user.password).toBeUndefined()

        const tokenCookie = response.headers["set-cookie"]
            ?.find((cookie) => cookie.startsWith("token="))
        expect(tokenCookie).toBeDefined()

        const token = decodeURIComponent(tokenCookie.split(";")[0].slice("token=".length))
        expect(jwt.verify(token, process.env.JWT_SECRET)).toMatchObject({
            id: user.id,
        })
    })

    it("rejects an incorrect password", async () => {
        await createUser()

        const response = await request(app)
            .post("/api/auth/login")
            .send({
                ...credentials,
                password: "wrong-password",
            })

        expect(response.status).toBe(401)
        expect(response.headers["set-cookie"]).toBeUndefined()
    })
})
