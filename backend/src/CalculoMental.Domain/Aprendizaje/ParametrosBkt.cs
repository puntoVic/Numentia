using CalculoMental.Domain.Comun;

namespace CalculoMental.Domain.Aprendizaje;

/// <summary>
/// Los cuatro parámetros del <i>Bayesian Knowledge Tracing</i> para una habilidad.
/// Van juntos en un objeto inmutable porque solo tienen sentido juntos.
/// </summary>
public sealed record ParametrosBkt
{
    /// <param name="inicial">P(L0): que ya la dominara antes de empezar.</param>
    /// <param name="aprendizaje">P(T): que la aprenda al practicar una vez.</param>
    /// <param name="descuido">P(S): que falle aunque la domine.</param>
    /// <param name="adivinar">P(G): que acierte sin dominarla. Tecleando la respuesta es mucho menor que eligiendo entre opciones.</param>
    public ParametrosBkt(double inicial, double aprendizaje, double descuido, double adivinar)
    {
        Inicial = Probabilidad.Exigir(inicial, "P(L0)");
        Aprendizaje = Probabilidad.Exigir(aprendizaje, "P(T)");
        Descuido = Probabilidad.Exigir(descuido, "P(S)");
        Adivinar = Probabilidad.Exigir(adivinar, "P(G)");

        // Si no, el modelo se da la vuelta: acertar bajaría el dominio y fallar lo subiría.
        if (descuido + adivinar >= 1)
        {
            throw new ExcepcionDeDominio("P(S) + P(G) debe ser menor que 1: acertar tiene que ser señal de dominio.");
        }
    }

    public double Inicial { get; }

    public double Aprendizaje { get; }

    public double Descuido { get; }

    public double Adivinar { get; }
}
