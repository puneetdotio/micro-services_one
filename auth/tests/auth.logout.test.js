const jwt = require("jsonwebtoken")
const request = require("supertest")
jest.mock("../src/db/redis", () => ({
    set: jest.fn().mockResolvedValue("OK"),
}))

const redis = require("../src/db/redis")
const app = require("../src/app")

const originalJwtSecret = process.env.JWT_SECRET

beforeAll(() => {
    process.env.JWT_SECRET = "test-jwt-secret"
})

afterAll(() => {
    if (originalJwtSecret === undefined) {
        delete process.env.JWT_SECRET
    } else {
        process.env.JWT_SECRET = originalJwtSecret
    }
})

beforeEach(() => {
    jest.clearAllMocks()
})

describe("GET /api/auth/logout", () => {
    it("clears the authentication cookie for an authenticated user", async () => {
        const token = jwt.sign(
            {
                id: "user-id",
                username: "testuser",
                email: "test@example.com",
                role: "user",
            },
            process.env.JWT_SECRET,
        )

        const response = await request(app)
            .get("/api/auth/logout")
            .set("Cookie", `token=${token}`)

        expect(response.status).toBe(200)
        expect(response.body.message).toBe("Logged out successfully")
        expect(redis.set).toHaveBeenCalledWith(
            `blacklist:${token}`,
            "true",
            "EX",
            24 * 60 * 60,
        )

        const tokenCookie = response.headers["set-cookie"]
            ?.find((cookie) => cookie.startsWith("token="))
        expect(tokenCookie).toBeDefined()
        expect(tokenCookie).toMatch(/Expires=Thu, 01 Jan 1970 00:00:00 GMT/i)
    })

    it("rejects a request without an authentication cookie", async () => {
        const response = await request(app).get("/api/auth/logout")

        expect(response.status).toBe(401)
        expect(response.body.message).toBe("Unauthorized")
        expect(response.headers["set-cookie"]).toBeUndefined()
    })

    it("rejects an invalid authentication token", async () => {
        const response = await request(app)
            .get("/api/auth/logout")
            .set("Cookie", "token=invalid-token")

        expect(response.status).toBe(401)
        expect(response.body.message).toBe("Unauthorized")
        expect(response.headers["set-cookie"]).toBeUndefined()
    })
})
