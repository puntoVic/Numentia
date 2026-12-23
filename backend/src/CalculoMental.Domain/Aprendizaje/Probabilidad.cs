using CalculoMental.Domain.Comun;

namespace CalculoMental.Domain.Aprendizaje;

internal static class Probabilidad
{
    /// <summary>Devuelve el valor si está entre 0 y 1; NaN tampoco pasa.</summary>
    public static double Exigir(double valor, string nombre) =>
        valor is >= 0 and <= 1
            ? valor
            : throw new ExcepcionDeDominio($"{nombre} debe estar entre 0 y 1.");
}
