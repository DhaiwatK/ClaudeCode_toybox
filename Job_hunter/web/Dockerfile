FROM golang:1.21-alpine

WORKDIR /app

# Copy all source code first
COPY . .

# Initialize go modules and download dependencies
RUN go mod tidy && go mod download

# Build the application
RUN go build -o server ./cmd/server

# Expose port
EXPOSE 8080

# Run the server
CMD ["./server"]
