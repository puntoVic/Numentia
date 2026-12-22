using System.Text.RegularExpressions;
using CalculoMental.Domain.Comun;

namespace CalculoMental.Domain.Aprendizaje;

/// <summary>
/// Identificador de una habilidad atómica (<i>knowledge component</i>), p. ej. <c>pasar-decena-suma</c>.
/// Es un texto y no un enum porque será la clave del mapa de habilidades en Cosmos DB: añadir o retirar
/// una habilidad no debe impedir leer lo que ya está guardado.
/// </summary>
public sealed partial record SkillId
{
    public const int LongitudMaxima = 60;

    public SkillId(string valor)
    {
        if (valor is null || valor.Length > LongitudMaxima || !Formato().IsMatch(valor))
        {
            throw new ExcepcionDeDominio(
                $"El identificador de una habilidad lleva minúsculas sin acentos, números y guiones ({LongitudMaxima} caracteres como máximo).");
        }

        Valor = valor;
    }

    public string Valor { get; }

    public override string ToString() => Valor;

    [GeneratedRegex(@"\A[a-z0-9]+(-[a-z0-9]+)*\z")]
    private static partial Regex Formato();
}
