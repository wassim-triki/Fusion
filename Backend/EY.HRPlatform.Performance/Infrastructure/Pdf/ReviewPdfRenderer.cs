using System.Globalization;
using EY.HRPlatform.Performance.Domain.Reviews;
using EY.HRPlatform.Performance.Domain.Settings;
using EY.HRPlatform.Performance.Features.Reviews;
using QuestPDF.Fluent;
using QuestPDF.Helpers;
using QuestPDF.Infrastructure;

namespace EY.HRPlatform.Performance.Infrastructure.Pdf;

/// <summary>
/// Lays out a released review from the reader's projection of the finalized record, so the file always matches what that
/// reader may see: the person's copy carries no potential; no copy carries calibration detail. It reads like the page
/// (D-188): the level on a meter that climbs to it with the person's own level outlined, the manager's words as a letter,
/// the goals' grades, how they worked on the same meter, the person's answers as notes, colleagues' quotes, the
/// acknowledgement. Rendering is deterministic for a review and copy: its dates are the release's, not the download's.
/// </summary>
public static class ReviewPdfRenderer
{
    private static readonly CultureInfo En = CultureInfo.GetCultureInfo("en-GB");
    private const string Ink = "#1B1F2A";
    private const string Soft = "#5B6272";
    private const string Rule = "#E4E7EE";
    private const string Panel = "#F4F6FA";
    private const string Track = "#E3E7EF";
    private const string Primary = "#2F5BEA";
    private const string Success = "#1F9D63";
    private const string Warning = "#D98A0B";
    /// <summary>The levels' ramp, light to deep (the page's level tones on white).</summary>
    private static readonly double[] Ramp = [0.25, 0.4, 0.55, 0.7, 0.85, 1];

    public static byte[] Render(PerformanceReviewDto review)
    {
        if (review.State != PerformanceReviewState.Finalized || review.FinalizedAt is not DateTime released)
            throw new InvalidOperationException("Only a released review has a PDF.");
        QuestPDF.Settings.License = LicenseType.Community;

        var scale = review.RatingScale.OrderBy(level => level.Value).ToList();
        int At(int? value) => scale.FindIndex(level => level.Value == value);
        var subject = review.Lens == "Subject";
        var reviewer = First(review.ReviewerDisplayName);
        var person = First(review.SubjectDisplayName);
        var goals = review.Items.Where(item => item.Kind == ReviewItemKind.Objective).ToList();
        var competencies = review.Items.Where(item => item.Kind == ReviewItemKind.Competency).ToList();
        decimal Grade(ReviewItemAssessmentDto item) => item.ManagerGrade ?? item.Grade ?? 0;
        var graded = goals.Any(goal => goal.Grade is not null || goal.ManagerGrade is not null);

        // Her questions and his are separate lists; they pair only where the same question was asked of both.
        var hers = review.Questions.Where(q => q.Audience == ReviewQuestionAudience.Person && !string.IsNullOrWhiteSpace(q.SelfAnswer))
            .OrderBy(q => q.SortOrder).ToList();
        var his = review.Questions.Where(q => q.Audience == ReviewQuestionAudience.Manager && !string.IsNullOrWhiteSpace(q.ManagerAnswer))
            .OrderBy(q => q.SortOrder).ToList();
        var letter = new List<string>();
        if (!string.IsNullOrWhiteSpace(review.ManagerAssessment?.Summary)) letter.Add(review.ManagerAssessment!.Summary.Trim());
        letter.AddRange(his.Select(q => q.ManagerAnswer!.Trim()));
        var notes = hers.Select(q => (q.Text, Answer: q.SelfAnswer!.Trim())).ToList();
        if (!string.IsNullOrWhiteSpace(review.SelfAssessment?.Summary))
            notes.Insert(0, (subject ? "In a few words" : $"{person}, in a few words", review.SelfAssessment!.Summary.Trim()));
        var peers = review.Peers?.People.Where(p => p.Answers is { Count: > 0 }).ToList() ?? [];

        return Document.Create(container => container.Page(page =>
            {
                page.Size(PageSizes.A4);
                page.MarginHorizontal(48);
                page.MarginVertical(40);
                page.DefaultTextStyle(text => text.FontSize(10).FontColor(Ink).LineHeight(1.35f));

                page.Header().PaddingBottom(18).Row(row =>
                {
                    row.RelativeItem().Text("Confidential").FontSize(8).FontColor(Soft);
                    row.AutoItem().Text(text =>
                    {
                        text.DefaultTextStyle(style => style.FontSize(8).FontColor(Soft));
                        text.CurrentPageNumber();
                        text.Span(" of ");
                        text.TotalPages();
                    });
                });

                page.Content().Column(column =>
                {
                    column.Spacing(22);

                    column.Item().Column(head =>
                    {
                        head.Item().Text(subject ? review.ReviewRoundName : $"{review.SubjectDisplayName}'s {review.ReviewRoundName}")
                            .FontSize(24).SemiBold().LineHeight(1.1f);
                        var role = string.Join(", ", new[] { review.SubjectJobTitle, review.SubjectOrgUnitName }.Where(v => !string.IsNullOrWhiteSpace(v)));
                        // A copy is printed and passed on: it always says whose it is.
                        head.Item().PaddingTop(6).Text(role.Length > 0 ? $"{review.SubjectDisplayName}, {role}" : review.SubjectDisplayName).FontColor(Soft);
                        head.Item().PaddingTop(2)
                            .Text($"From {review.ReviewerDisplayName}, released {released.ToString("d MMMM yyyy", En)}").FontColor(Soft);
                    });

                    // The level: the meter climbs to it in the levels' ramp; their own level is outlined on it.
                    column.Item().Background(Panel).CornerRadius(10).PaddingVertical(20).PaddingHorizontal(22).Column(result =>
                    {
                        var at = At(review.FinalRating);
                        var own = At(review.SelfAssessment?.OverallRating);
                        result.Item().Row(row =>
                        {
                            row.RelativeItem().Text($"Overall, from {reviewer}").FontSize(9).SemiBold().FontColor(Soft);
                            var last = review.Year?.LastResult?.Label;
                            if (last is not null) row.AutoItem().Text($"Last year {last}").FontSize(9).FontColor(Soft);
                        });
                        result.Item().PaddingTop(6).Text(at >= 0 ? scale[at].Label : "Not rated").FontSize(30).SemiBold().LineHeight(1.1f);
                        if (scale.Count > 0)
                        {
                            result.Item().PaddingTop(14).Element(slot => Meter(slot, scale.Count, at, own, 7));
                            result.Item().PaddingTop(6).Row(labels =>
                            {
                                labels.Spacing(5);
                                for (var i = 0; i < scale.Count; i++)
                                {
                                    var label = labels.RelativeItem().AlignCenter().Text(scale[i].Label).FontSize(7.5f);
                                    if (i == at) label.SemiBold().FontColor(Ink); else label.FontColor(Soft);
                                }
                            });
                        }
                        if (own >= 0)
                            result.Item().PaddingTop(12).Text($"{(subject ? "You" : person)} said {scale[own].Label}").FontSize(9).SemiBold().FontColor(Soft);
                        if (review.Potential is ReviewPotential potential)
                            result.Item().PaddingTop(4).Text($"Potential: {potential}").FontSize(9).SemiBold().FontColor(Soft);
                    });

                    // The manager's words as a letter: one open quote mark hangs in the margin.
                    if (letter.Count > 0)
                        Section(column, $"{reviewer}'s words", body => body.Item().Row(row =>
                        {
                            row.ConstantItem(26).Text("“").FontSize(34).FontColor(Blend(Primary, 0.55)).LineHeight(1);
                            row.RelativeItem().Column(words =>
                            {
                                words.Spacing(10);
                                foreach (var paragraph in letter) words.Item().Text(paragraph).FontSize(11.5f).LineHeight(1.5f);
                            });
                        }));

                    if (goals.Count > 0)
                        Section(column, subject ? "Your goals" : $"{person}'s goals", body =>
                        {
                            body.Spacing(12);
                            foreach (var goal in goals.OrderByDescending(Grade))
                                body.Item().ShowEntire().Column(entry =>
                                {
                                    entry.Item().Text(goal.Title).SemiBold();
                                    if (graded)
                                    {
                                        var grade = (float)Math.Clamp(Grade(goal), 0, 1);
                                        entry.Item().PaddingTop(5).Row(row =>
                                        {
                                            row.RelativeItem().AlignMiddle().Height(5).Row(bar =>
                                            {
                                                var fill = Grade(goal) >= 1 ? Success : Grade(goal) < 0.5m ? Warning : "#8A91A0";
                                                if (grade > 0) bar.RelativeItem(grade).Background(fill).CornerRadius(2.5f);
                                                if (grade < 1) bar.RelativeItem(1 - grade).Background(Track).CornerRadius(2.5f);
                                            });
                                            row.ConstantItem(44).AlignRight().Text($"{Math.Round(Grade(goal) * 100)}%").SemiBold();
                                        });
                                    }
                                    if (!string.IsNullOrWhiteSpace(goal.ManagerGradeReason))
                                        entry.Item().PaddingTop(3).Text($"{reviewer} changed the grade: {goal.ManagerGradeReason}").FontSize(9).FontColor(Soft);
                                });
                        }, graded ? $"{Math.Round(PlanGrade(goals, Grade) * 100)}%" : null);

                    if (competencies.Count > 0)
                        Section(column, subject ? "Your skills" : $"{person}'s skills", body =>
                        {
                            foreach (var (item, index) in competencies.Select((item, index) => (item, index)))
                                body.Item().BorderTop(index > 0 ? 0.5f : 0).BorderColor(Rule).PaddingVertical(8).Row(row =>
                                {
                                    row.RelativeItem().AlignMiddle().Text(item.Title).SemiBold();
                                    var level = At(item.ManagerRating);
                                    row.ConstantItem(96).AlignMiddle().AlignRight().PaddingRight(14).Text(level >= 0 ? scale[level].Label : "Not rated");
                                    row.ConstantItem(170).AlignMiddle().Element(slot => Meter(slot, scale.Count, level, At(item.SelfRating), 4));
                                });
                        }, key: (reviewer, subject ? "You" : person), whole: true);

                    if (notes.Count > 0)
                        Section(column, subject ? "What you wrote" : $"What {person} wrote", body => body.Item().Table(table =>
                        {
                            table.ColumnsDefinition(columns => { columns.RelativeColumn(); columns.RelativeColumn(); });
                            foreach (var (question, answer) in notes)
                                table.Cell().Padding(4).Background(Panel).CornerRadius(8).Padding(12).Column(note =>
                                {
                                    note.Item().Text(question).FontSize(8.5f).SemiBold();
                                    note.Item().PaddingTop(4).Text(answer).FontSize(9.5f);
                                });
                        }));

                    if (peers.Count > 0)
                        Section(column, "From colleagues", body =>
                        {
                            body.Spacing(8);
                            foreach (var peer in peers)
                                body.Item().ShowEntire().Background(Panel).CornerRadius(8).Padding(12).Column(quote =>
                                {
                                    quote.Item().Text(peer.DisplayName).FontSize(9).SemiBold();
                                    foreach (var answer in peer.Answers!)
                                        quote.Item().PaddingTop(4).Text($"“{answer.Text}”").Italic();
                                });
                        });

                    column.Item().ShowEntire().Column(done =>
                    {
                        if (review.Acknowledgement is { } acknowledgement)
                        {
                            done.Item().Text($"Acknowledged by {person} on {acknowledgement.At.ToString("d MMMM yyyy", En)}").SemiBold().FontColor(Success);
                            if (!string.IsNullOrWhiteSpace(acknowledgement.Comment))
                                done.Item().PaddingTop(4).Text($"“{acknowledgement.Comment}”").Italic();
                        }
                        else done.Item().Text("Not acknowledged yet").FontColor(Soft);
                    });
                });

                page.Footer().Row(row =>
                {
                    row.RelativeItem().Text($"From the released record of {released.ToString("d MMM yyyy, HH:mm", En)} UTC").FontSize(7.5f).FontColor(Soft);
                    row.AutoItem().Text("Fusion").FontSize(7.5f).SemiBold().FontColor(Soft);
                });
            }))
            .WithMetadata(new DocumentMetadata
            {
                Title = $"{review.ReviewRoundName}, {review.SubjectDisplayName}",
                Author = "Fusion",
                CreationDate = released,
                ModifiedDate = released,
            })
            .GeneratePdf();
    }

    /// <summary>One segment per level, filled in the ramp up to the given level; their own level outlined.</summary>
    private static void Meter(IContainer slot, int count, int at, int own, float height)
        => slot.Row(row =>
        {
            row.Spacing(height > 5 ? 5 : 3);
            for (var i = 0; i < count; i++)
            {
                var fill = i <= at ? Blend(Primary, Ramp[count <= 1 ? 0 : (int)Math.Round(i * (Ramp.Length - 1) / (double)(count - 1))]) : Track;
                // Every slot is as tall as the outline, so the outlined level sits on the line with the others.
                var segment = row.RelativeItem().Height(height + 4).AlignMiddle();
                if (i == own) segment.Height(height + 4).Border(1.2f).BorderColor(Ink).CornerRadius((height + 4) / 2).Padding(1.5f)
                    .Background(fill).CornerRadius((height + 1) / 2);
                else segment.Height(height).Background(fill).CornerRadius(height / 2);
            }
        });

    private static void Section(ColumnDescriptor column, string title, Action<ColumnDescriptor> content, string? figure = null,
        (string Them, string You)? key = null, bool whole = false)
        => column.Item().Element(item => whole ? item.ShowEntire() : item).Column(section =>
        {
            section.Item().PaddingBottom(10).Row(row =>
            {
                row.RelativeItem().Text(title).FontSize(13).SemiBold();
                if (figure is not null) row.AutoItem().Text(figure).FontSize(13).SemiBold();
                if (key is { } marks)
                    row.AutoItem().AlignMiddle().Row(legend =>
                    {
                        legend.Spacing(5);
                        legend.AutoItem().AlignMiddle().Width(14).Height(4).Background(Blend(Primary, 0.7)).CornerRadius(2);
                        legend.AutoItem().PaddingRight(10).Text(marks.Them).FontSize(8.5f).FontColor(Soft);
                        legend.AutoItem().AlignMiddle().Width(14).Height(7).Border(1.2f).BorderColor(Ink).CornerRadius(3.5f);
                        legend.AutoItem().Text(marks.You).FontSize(8.5f).FontColor(Soft);
                    });
            });
            content(section);
        });

    private static decimal PlanGrade(IReadOnlyList<ReviewItemAssessmentDto> goals, Func<ReviewItemAssessmentDto, decimal> grade)
    {
        var total = goals.Sum(goal => goal.Weight ?? 0);
        return total <= 0 ? goals.Average(grade) : goals.Sum(goal => grade(goal) * (goal.Weight ?? 0)) / total;
    }

    private static string First(string name) => name.Trim().Split(' ', StringSplitOptions.RemoveEmptyEntries).FirstOrDefault() ?? name;

    /// <summary>The colour at a share of its strength over white, as the page's tones sit over its surface.</summary>
    private static string Blend(string hex, double share)
    {
        int Channel(int at) => Convert.ToInt32(hex.Substring(at, 2), 16);
        int Mix(int value) => (int)Math.Round(255 + (value - 255) * share);
        return $"#{Mix(Channel(1)):X2}{Mix(Channel(3)):X2}{Mix(Channel(5)):X2}";
    }
}
