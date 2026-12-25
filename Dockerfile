# Stage 1: Build the JAR with Maven and Java 21
FROM maven:3.9-eclipse-temurin-21-alpine AS build
WORKDIR /app
COPY pom.xml .
RUN mvn dependency:go-offline -B
COPY src ./src
RUN mvn clean package -DskipTests -B

# Stage 2: Lightweight Java 21 runtime image
FROM eclipse-temurin:21-jre-alpine
WORKDIR /app
COPY --from=build /app/target/*.jar app.jar
EXPOSE 8080
ENTRYPOINT ["java", "-jar", "app.jar"]

WORKDIR /app
COPY pom.xml maven-settings.xml ./
RUN mvn -s maven-settings.xml dependency:go-offline -B
COPY src ./src
RUN mvn -s maven-settings.xml clean package -DskipTests -B
