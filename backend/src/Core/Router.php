<?php

declare(strict_types=1);

namespace App\Core;

final class Router
{
    /** @var list<array{method: string, path: string, handler: callable, middlewares: list<callable>}> */
    private array $routes = [];

    /**
     * @param list<callable> $middlewares
     */
    public function add(string $method, string $path, callable $handler, array $middlewares = []): void
    {
        $this->routes[] = [
            'method' => strtoupper($method),
            'path' => rtrim($path, '/') ?: '/',
            'handler' => $handler,
            'middlewares' => $middlewares,
        ];
    }

    public function dispatch(Request $request): void
    {
        foreach ($this->routes as $route) {
            if ($route['method'] !== $request->method) {
                continue;
            }

            $params = $this->matchPath($route['path'], $request->path);
            if ($params === null) {
                continue;
            }

            $request->params = $params;
            foreach ($route['middlewares'] as $middleware) {
                $middleware($request);
            }
            ($route['handler'])($request);
            return;
        }

        Response::error('Endpoint tidak ditemukan.', 404);
    }

    /**
     * @return array<string, string>|null
     */
    private function matchPath(string $routePath, string $requestPath): ?array
    {
        if ($routePath === $requestPath) {
            return [];
        }

        if (!str_contains($routePath, '{')) {
            return null;
        }

        $pattern = preg_replace('/\{([a-zA-Z_][a-zA-Z0-9_]*)\}/', '(?P<$1>[^/]+)', $routePath);
        if ($pattern === null) {
            return null;
        }

        if (preg_match('#^' . $pattern . '$#', $requestPath, $matches) !== 1) {
            return null;
        }

        $params = [];
        foreach ($matches as $key => $value) {
            if (is_string($key)) {
                $params[$key] = $value;
            }
        }
        return $params;
    }
}
