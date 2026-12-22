using CalculoMental.Domain.Sesiones;

namespace CalculoMental.Domain.Generacion.Retos;

/// <summary>
/// Restas que parten de un número hasta 30, 40… 1000. Los niveles están en <see cref="DescomposicionesHasta"/>;
/// en el 5, a veces falta el segundo número.
/// </summary>
public sealed class RestasHastaGenerador(TipoReto reto, int hasta) : IGeneradorReto
{
    private readonly DescomposicionesHasta _descomposiciones = new(hasta);

    public TipoReto Reto => reto;

    public int NumeroMayor => hasta;

    public Problema Generar(NivelDificultad nivel, Random azar)
    {
        ArgumentNullException.ThrowIfNull(nivel);
        ArgumentNullException.ThrowIfNull(azar);

        var (total, parte) = _descomposiciones.Elegir(nivel, azar);
        var incognita = nivel.Valor == NivelDificultad.Maximo && azar.Next(3) == 0
            ? Incognita.SegundoTermino
            : Incognita.Resultado;

        return Problema.Resta(total, parte, nivel, incognita);
    }
}
