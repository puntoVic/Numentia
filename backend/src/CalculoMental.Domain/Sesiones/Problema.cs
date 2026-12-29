using System.Globalization;
using CalculoMental.Domain.Comun;

namespace CalculoMental.Domain.Sesiones;

/// <summary>
/// Problema generado en memoria por el motor. No existe un banco de problemas: un problema
/// solo se guarda dentro del intento que lo respondió.
/// Se modela con números y no con texto para que la PWA pueda dibujar ayudas visuales
/// (marcos de 10, regletas) y para analizar en qué hechos numéricos falla el niño.
/// </summary>
public sealed record Problema
{
    public const int ValorMaximo = 1000;

    public Problema(int a, Operador operador, int b, Incognita incognita, NivelDificultad nivel, OtroLado? otroLado = null)
    {
        ArgumentNullException.ThrowIfNull(nivel);

        if (a is < 0 or > ValorMaximo || b is < 0 or > ValorMaximo)
        {
            throw new ExcepcionDeDominio($"Los términos deben estar entre 0 y {ValorMaximo}.");
        }

        if (!Enum.IsDefined(operador) || !Enum.IsDefined(incognita))
        {
            throw new ExcepcionDeDominio("Operador o incógnita no válidos.");
        }

        if (operador == Operador.Resta && b > a)
        {
            throw new ExcepcionDeDominio("En primaria las restas no dan resultados negativos.");
        }

        if (incognita == Incognita.Signo)
        {
            if (otroLado is null)
            {
                throw new ExcepcionDeDominio("Para preguntar cuál vale más hacen falta dos lados.");
            }
        }
        else if (otroLado is not null && (otroLado.Valor != (operador == Operador.Suma ? a + b : a - b) || incognita == Incognita.Resultado))
        {
            throw new ExcepcionDeDominio("Los dos lados tienen que valer lo mismo, y el número que falta no puede ser el resultado.");
        }

        A = a;
        Operador = operador;
        B = b;
        Incognita = incognita;
        Nivel = nivel;
        OtroLado = otroLado;
    }

    public int A { get; }

    public Operador Operador { get; }

    public int B { get; }

    public Incognita Incognita { get; }

    public NivelDificultad Nivel { get; }

    /// <summary>
    /// La cuenta que se ve en lugar del resultado, o nulo si se ve el número. La usan «La balanza», donde los dos lados
    /// valen lo mismo, y «Duelo de cantidades», donde se pregunta cuál vale más.
    /// </summary>
    public OtroLado? OtroLado { get; }

    public int Resultado => Operador == Operador.Suma ? A + B : A - B;

    /// <summary>Lo que ve el niño, sin el nivel: sirve para no repetirle el mismo problema.</summary>
    public HuellaProblema Huella => new(A, Operador, B, Incognita, OtroLado);

    /// <summary>El número que falta. Si se pregunta el signo: 1 si gana el primer lado, 2 si gana el segundo y 0 si valen lo mismo.</summary>
    public int RespuestaCorrecta => Incognita switch
    {
        Incognita.PrimerTermino => A,
        Incognita.SegundoTermino => B,
        Incognita.Signo => Resultado == OtroLado!.Valor ? 0 : Resultado > OtroLado.Valor ? 1 : 2,
        _ => Resultado,
    };

    /// <summary>Texto con la incógnita como "?", p. ej. "7 + ? = 10", "8 + 5 = 10 + ?" o "8 + 5 ? 11".</summary>
    public string Enunciado => (Incognita, OtroLado) switch
    {
        (Incognita.Signo, _) => $"{new OtroLado(A, Operador, B)} ? {OtroLado}",
        (_, null) => $"{Cuenta} = {Mostrar(Resultado, Incognita.Resultado)}",
        _ => $"{OtroLado} = {Cuenta}",
    };

    private string Cuenta =>
        $"{Mostrar(A, Incognita.PrimerTermino)} {(Operador == Operador.Suma ? '+' : '-')} {Mostrar(B, Incognita.SegundoTermino)}";

    public static Problema Suma(
        int a, int b, NivelDificultad nivel, Incognita incognita = Incognita.Resultado, OtroLado? otroLado = null) =>
        new(a, Operador.Suma, b, incognita, nivel, otroLado);

    public static Problema Resta(int a, int b, NivelDificultad nivel, Incognita incognita = Incognita.Resultado) =>
        new(a, Operador.Resta, b, incognita, nivel);

    private string Mostrar(int valor, Incognita casilla) =>
        casilla == Incognita ? "?" : valor.ToString(CultureInfo.InvariantCulture);
}

/// <summary>Dos problemas con la misma huella le parecen el mismo al niño, aunque se generaran en niveles distintos.</summary>
public readonly record struct HuellaProblema(
    int A, Operador Operador, int B, Incognita Incognita, OtroLado? OtroLado = null);
